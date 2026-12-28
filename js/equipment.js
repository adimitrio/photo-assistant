
import { activeEquipment, normalizeSetup } from './assistant.js';
import { validateLens } from './storage.js';
import { number, fText } from './photography.js';
import { check, esc, heading, icon, input, panelTitle, select } from './ui.js';

const types = {
  cameras:{title:'Cámaras',single:'cámara',glyph:'camera'},
  lenses:{title:'Lentes',single:'lente',glyph:'target'},
  accessories:{title:'Accesorios',single:'accesorio',glyph:'bag'}
};

export function mountEquipment(root,app) {
  const { state } = app;
  const { lens,camera } = activeEquipment(state);
  const lensInfo = l => {
    const fixed = l.min === l.max;
    return (fixed ? number(l.min) : number(l.min) + '–' + number(l.max)) + ' mm · ' +
      (fixed ? number(l.min*camera.crop) : number(l.min*camera.crop) + '–' + number(l.max*camera.crop)) +
      ' mm equivalentes · ' + fText(l.wide) + (l.tele !== l.wide ? '–' + fText(l.tele) : '') + ' a ' + fText(l.closed) +
      ' · ' + (l.oss ? 'Con estabilización' : 'Sin estabilización') + ' · ' + l.focus;
  };
  root.innerHTML = heading('bag','Mi equipo','Administrá los cuerpos, lentes y accesorios que llevás a tus sesiones.') +
    '<div class="columns equal"><div class="stack">' + Object.entries(types).map(([collection,type],index)=>{
      const items = state[collection];
      const chosen = collection === 'cameras' ? camera.id : collection === 'lenses' ? lens.id : '';
      const content = items.map(item=>'<article class="list-card' + (item.id === chosen ? ' equipment-active' : '') +
        '"><h3>' + esc(item.brand) + ' ' + esc(item.model) + '</h3><p class="muted">' +
        (collection === 'lenses' ? lensInfo(item) : collection === 'cameras' ? 'Recorte ' + number(item.crop) + '× · ' + (item.ibis ? 'Con IBIS' : 'Sin IBIS') : esc(item.kind)) + '</p>' +
        (item.notes ? '<p>' + esc(item.notes) + '</p>' : '') + '<div class="actions">' +
        (collection !== 'accessories' ? (item.id === chosen ? '<span class="hint">En uso</span>' : '<button type="button" data-action="use" data-id="' + item.id + '">Usar</button>') : '') +
        '<button type="button" data-action="edit" data-id="' + item.id + '">Editar</button>' +
        '<button type="button" data-action="delete" data-id="' + item.id + '"' + (collection !== 'accessories' && items.length === 1 ? ' disabled title="Conservá al menos un elemento"' : '') + '>Eliminar</button></div></article>').join('');
      return (index === 2 ? '</div><div class="stack">' : '') + '<section class="panel stack" data-collection="' + collection +
        '"><div class="section-head" style="margin:0"><h2>' + icon(type.glyph) + type.title + '</h2><button type="button" data-action="add">' + icon('plus') +
        ' Agregar</button></div>' + (content || '<p class="hint">Todavía no agregaste accesorios.</p>') + '</section>';
    }).join('') + '</div></div>';
  root.querySelector('.columns').addEventListener('click',event=>{
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const collection = button.closest('[data-collection]').dataset.collection;
    const { action,id } = button.dataset;
    const item = state[collection].find(record=>record.id === id);
    if (action === 'add' || action === 'edit') gearEditor(app,collection,item);
    if (action === 'use') {
      if (collection === 'cameras') state.cameraId = id;
      if (collection === 'lenses') state.setup = {...state.setup,lensId:id,focal:item.min};
      app.save(); app.render();
      root.querySelector('[data-collection="' + collection + '"] [data-action=edit][data-id="' + id + '"]')?.focus();
    }
    if (action === 'delete') app.confirm('Eliminar ' + types[collection].single, '¿Querés eliminar ' + item.brand + ' ' + item.model + ' del inventario?',()=>{
      state[collection] = state[collection].filter(record=>record.id !== id);
      if (collection === 'cameras' && state.cameraId === id) state.cameraId = state.cameras[0].id;
      if (collection === 'lenses') state.setup = normalizeSetup(state.setup,state);
      app.save(); app.render(); app.notify('Elemento eliminado.');
    });
  });
}

function gearEditor(app,collection,existing) {
  const { state } = app;
  const item = existing ?? { brand:'',model:'',notes:'',min:25,max:25,wide:2.8,tele:2.8,closed:16,crop:1.5,focus:'AF/MF',kind:'Trípode' };
  const numeric = (key,title,min,max) => input(key,title,item[key],'type="number" step="any" required min="' + min + '" max="' + max + '"');
  app.modal((existing ? 'Editar ' : 'Agregar ') + types[collection].single,'<form class="stack"><div class="fields">' +
    input('brand','Marca',item.brand,'required maxlength="100"') + input('model','Modelo',item.model,'required maxlength="100"') +
    (collection === 'lenses' ? numeric('min','Focal mínima (mm)',1,2000) + numeric('max','Focal máxima (mm)',1,2000) +
      numeric('wide','Apertura máxima en focal mínima',.5,64) + numeric('tele','Apertura máxima en focal máxima',.5,64) +
      numeric('closed','Apertura mínima (número f mayor)',.5,128) + select('focus','Enfoque',[['AF/MF','AF y MF'],['MF','Solo manual']],item.focus) +
      check('oss','Estabilización óptica',item.oss) : collection === 'cameras' ? numeric('crop','Factor de recorte',.5,12) +
      check('ibis','Estabilización en el cuerpo',item.ibis) : input('kind','Tipo',item.kind,'required maxlength="100"')) +
    '<label class="field full">Notas personales<textarea name="notes" rows="3" maxlength="1000">' + esc(item.notes) + '</textarea></label></div>' +
    '<p class="hint" id="gear-error" role="status"></p><button class="primary">Guardar</button></form>',content=>{
      const form = content.querySelector('form');
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const raw = Object.fromEntries(new FormData(form));
        const entry = { id:existing?.id ?? crypto.randomUUID(),brand:raw.brand.trim(),model:raw.model.trim(),notes:raw.notes.trim() };
        if (collection === 'lenses') Object.assign(entry,{ min:+raw.min,max:+raw.max,wide:+raw.wide,tele:+raw.tele,closed:+raw.closed,focus:raw.focus,oss:raw.oss === 'on' });
        if (collection === 'cameras') Object.assign(entry,{ crop:+raw.crop,ibis:raw.ibis === 'on' });
        if (collection === 'accessories') entry.kind = raw.kind.trim();
        const error = content.querySelector('#gear-error');
        if (!entry.brand || !entry.model || entry.kind === '') {
          error.textContent = 'Completá la marca, el modelo y el tipo si corresponde.';
          return;
        }
        if (collection === 'lenses' && !validateLens(entry)) {
          error.textContent = 'Revisá el orden de las focales y aperturas. En un lente fijo, las dos aperturas máximas deben coincidir.';
          return;
        }
        state[collection] = existing ? state[collection].map(record=>record.id === entry.id ? entry : record) : [...state[collection],entry];
        state.setup = normalizeSetup(state.setup,state);
        app.save(); app.closeModal(); app.render(); app.notify('Equipo guardado.');
      });
    });
}
