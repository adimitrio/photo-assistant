
import { goals, lights, motions, scenes } from '../data/scenes.js';
import { normalizeSetup } from './assistant.js';
import { exportPresets, importPresets } from './storage.js';
import { check, esc, icon, input, select } from './ui.js';

export function openPresets(app, onlyFavorites = false) {
  const shown = app.state.presets.filter(preset=>!onlyFavorites || preset.favorite);
  app.modal('Presets y favoritos','<div class="stack"><div class="actions">' +
    '<button type="button" data-filter="all" aria-pressed="' + !onlyFavorites + '">Todos</button>' +
    '<button type="button" data-filter="favorites" aria-pressed="' + onlyFavorites + '">Favoritos</button>' +
    '<button type="button" data-action="add">' + icon('plus') + ' Guardar actual</button></div>' +
    '<div class="actions"><button type="button" data-action="export">Exportar JSON</button><button type="button" data-action="import">Importar JSON</button>' +
    '<input id="import-file" type="file" accept=".json,application/json" hidden></div>' +
    '<p id="preset-status" class="hint" role="status"></p>' +
    (shown.length ? shown.map(preset=>'<article class="list-card" data-preset="' + preset.id + '"><div class="section-head" style="margin:0"><h3>' +
      esc(preset.name) + '</h3><button type="button" class="icon-button" data-action="favorite" aria-label="' +
      (preset.favorite ? 'Quitar de favoritos' : 'Marcar como favorito') + '" aria-pressed="' + preset.favorite + '">' + icon('star') + '</button></div>' +
      '<p class="muted">' + scenes[preset.setup.scene][0] + ' · ' + lights[preset.setup.light][0] + ' · ' + goals[preset.setup.goal] + '</p>' +
      '<div class="actions"><button type="button" class="primary" data-action="apply">Usar</button><button type="button" data-action="edit">Editar</button>' +
      '<button type="button" data-action="duplicate">Duplicar</button><button type="button" data-action="delete">Eliminar</button></div></article>').join('') :
      '<p class="hint">Todavía no tenés presets en esta vista.</p>') + '</div>',content=>{
      const fileInput = content.querySelector('#import-file');
      const status = content.querySelector('#preset-status');
      fileInput.addEventListener('change',async()=>{
        const file = fileInput.files[0];
        if (!file) return;
        try {
          if (file.size > 1024*1024) throw new Error('Elegí un JSON de hasta 1 MB.');
          const before = app.state.presets.length;
          app.state.presets = importPresets(await file.text(),app.state.presets);
          const count = app.state.presets.length - before;
          app.save(); openPresets(app); app.notify(count + ' presets importados.');
        } catch (error) { status.textContent = error instanceof SyntaxError ? 'El archivo no contiene JSON válido.' : error.message; }
      });
      content.querySelector('.stack').addEventListener('click',event=>{
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.filter) { openPresets(app,button.dataset.filter === 'favorites'); return; }
        const preset = app.state.presets.find(item=>item.id === button.closest('[data-preset]')?.dataset.preset);
        switch (button.dataset.action) {
          case 'add': openPresetEditor(app,null,onlyFavorites); break;
          case 'export': {
            const url = URL.createObjectURL(new Blob([exportPresets(app.state)],{type:'application/json'}));
            const link = document.createElement('a');
            link.href = url; link.download = 'photo-assistant-presets.json'; link.click();
            setTimeout(()=>URL.revokeObjectURL(url),1500);
            break;
          }
          case 'import': fileInput.click(); break;
          case 'favorite': {
            preset.favorite = !preset.favorite; app.save();
            if (onlyFavorites && !preset.favorite) { openPresets(app,true); break; }
            button.setAttribute('aria-pressed',String(preset.favorite));
            button.setAttribute('aria-label',preset.favorite ? 'Quitar de favoritos' : 'Marcar como favorito');
            break;
          }
          case 'apply': {
            app.state.setup = normalizeSetup(preset.setup,app.state);
            app.save(); app.closeModal(); app.go('asistente'); app.notify('Preset aplicado.');
            break;
          }
          case 'edit': openPresetEditor(app,preset,onlyFavorites); break;
          case 'duplicate':
            app.state.presets.push({ ...preset,id:crypto.randomUUID(),name:preset.name.slice(0,92) + ' · copia',setup:{...preset.setup} });
            app.save(); openPresets(app,onlyFavorites); app.notify('Preset duplicado.'); break;
          case 'delete':
            app.confirm('Eliminar preset','¿Querés eliminar «' + preset.name + '»?',()=>{
              app.state.presets = app.state.presets.filter(item=>item.id !== preset.id);
              app.save(); openPresets(app,onlyFavorites); app.notify('Preset eliminado.');
            },()=>openPresets(app,onlyFavorites)); break;
        }
      });
    });
}

export function openPresetEditor(app, preset, onlyFavorites = false) {
  const state = app.state;
  const setup = preset && normalizeSetup(preset.setup,state);
  app.modal(preset ? 'Editar preset' : 'Guardar preset','<form class="stack">' +
    input('name','Nombre del preset',preset?.name ?? '', 'required maxlength="100"') +
    (setup ? '<div class="fields">' +
      select('scene','Escena',Object.entries(scenes).map(([key,[label]])=>[key,label]),setup.scene,'full') +
      select('light','Iluminación',Object.entries(lights).map(([key,[label]])=>[key,label]),setup.light) +
      select('motion','Movimiento del sujeto',Object.entries(motions),setup.motion) +
      select('goal','Resultado deseado',Object.entries(goals),setup.goal,'full') +
      select('lensId','Lente',state.lenses.map(lens=>[lens.id,lens.brand + ' ' + lens.model]),setup.lensId) +
      input('focal','Distancia focal (mm)',setup.focal,'type="number" step="any" required') + '</div><div class="checks">' +
      check('tripod','Trípode',setup.tripod) + check('flash','Flash',setup.flash) + check('stabilization','Estabilización si está disponible',setup.stabilization) + '</div>' : '') +
    '<button class="primary">Guardar</button></form>',content=>{
      const form = content.querySelector('form');
      form.elements.name.addEventListener('input',()=>form.elements.name.setCustomValidity(''));
      if (setup) {
        const updateFocal = ()=>{
          const lens = state.lenses.find(item=>item.id === form.elements.lensId.value);
          const control = form.elements.focal;
          control.min = lens.min;
          control.max = lens.max;
          control.readOnly = lens.min === lens.max;
          control.value = Math.max(lens.min,Math.min(lens.max,control.valueAsNumber || lens.min));
        };
        form.elements.lensId.addEventListener('change',updateFocal);
        updateFocal();
      }
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const name = form.elements.name.value.trim();
        if (!name) {
          form.elements.name.setCustomValidity('Ingresá un nombre para el preset.');
          form.elements.name.reportValidity();
          return;
        }
        if (preset) {
          const { scene,light,motion,goal,lensId,focal,tripod,flash,stabilization } = Object.fromEntries(new FormData(form));
          preset.name = name;
          preset.setup = normalizeSetup({scene,light,motion,goal,lensId,focal:+focal,tripod:tripod === 'on',
            flash:flash === 'on',stabilization:stabilization === 'on'},state);
        } else {
          app.state.presets.unshift({id:crypto.randomUUID(),name,favorite:onlyFavorites,setup:{...app.state.setup}});
        }
        app.save(); openPresets(app,onlyFavorites); app.notify('Preset guardado.');
      });
    });
}
