
import { lights, scenes, motions, goals } from '../data/scenes.js';
import { recommend } from './recommendations.js';
import { clamp, number } from './photography.js';
import { check, details, heading, icon, input, panelTitle, select } from './ui.js';

export function activeEquipment(state) {
  const lens = state.lenses.find(item=>item.id === state.setup.lensId) ?? state.lenses[0];
  const camera = state.cameras.find(item=>item.id === state.cameraId) ?? state.cameras[0];
  return { lens, camera };
}

export function normalizeSetup(setup,state) {
  const lens = state.lenses.find(item=>item.id === setup.lensId) ?? state.lenses[0];
  return { ...setup, lensId: lens.id, focal: clamp(setup.focal,lens.min,lens.max) };
}

export function mountAssistant(root, app) {
  const { state } = app;
  const { lens, camera } = activeEquipment(state);
  const { setup } = state;
  root.innerHTML = heading('camera', 'Asistente de captura', 'Elegí tu escena y encontrá un punto de partida para la próxima foto.') +
    '<button class="jump-result" type="button">' + icon('target') + ' Ver ajustes sugeridos</button>' +
    '<div class="columns"><div class="stack"><section class="panel">' + panelTitle('camera','Tipo de fotografía') +
    '<div class="scenes">' + Object.entries(scenes).map(([key,[name,glyph]]) => '<button type="button" class="scene" data-scene="' + key +
      '" aria-pressed="' + (setup.scene === key) + '">' + icon(glyph) + '<span>' + name + '</span></button>').join('') +
    '</div></section><section class="panel">' + panelTitle('sliders','Condiciones de captura') +
    '<form class="stack" id="capture"><div class="fields">' +
    select('light','Iluminación',Object.entries(lights).map(([key,[title]])=>[key,title]),setup.light) +
    select('motion','Movimiento del sujeto',Object.entries(motions),setup.motion) +
    select('goal','Resultado deseado',Object.entries(goals),setup.goal,'full') + '</div></form></section>' +
    '<section class="panel" id="capture-gear">' + panelTitle('bag','Equipo para la toma') + '<div class="stack">' +
    '<div class="fields">' + select('lensId','Lente',state.lenses.map(l=>[l.id,l.brand + ' ' + l.model]),lens.id) +
    input('focal','Distancia focal (mm)',setup.focal,'type="number" step="any" min="' + lens.min + '" max="' + lens.max + '"' + (lens.min === lens.max ? ' readonly' : '')) +
    '</div><p class="equipment-line" id="gear-equivalent"></p><div class="checks">' +
    check('tripod','Trípode',setup.tripod) + check('flash','Flash',setup.flash) +
    check('stabilization','Estabilización',setup.stabilization && (lens.oss || camera.ibis),!(lens.oss || camera.ibis)) +
    '</div></div></section></div><div class="stack" id="recommendation"></div></div>';
  const target = root.querySelector('#recommendation');
  const update = () => {
    const rec = recommend(state.setup, lens, camera, state.format);
    const openTips = [...target.querySelectorAll('details')].map(node=>node.open);
    const [a,t,iso,...others] = rec.rows;
    root.querySelector('#gear-equivalent').textContent = camera.brand + ' ' + camera.model + ' · ' +
      number(state.setup.focal * camera.crop) + ' mm equivalentes' + (lens.oss || camera.ibis ? '' : ' · Sin estabilización');
    target.innerHTML = '<section class="panel result" aria-labelledby="recommendation-title">' +
      '<div class="result-head"><div class="section-head"><div class="eyebrow" style="margin:0">' + icon('target') +
      ' Ajustes sugeridos</div><button type="button" class="icon-button" data-save aria-label="Guardar como preset" title="Guardar como preset">' + icon('bookmark') + '</button></div>' +
      '<div class="mode-line"><span class="mode-letter" aria-hidden="true">' + rec.mode + '</span><div><h2 id="recommendation-title" tabindex="-1">' +
      rec.modeName + '</h2><p>Modo ' + rec.mode + ' · Punto de partida</p></div></div></div>' +
      '<dl class="metrics">' + [a,t,iso].map(([label,value,owner])=>'<div class="metric"><dt>' + label + '</dt><dd>' + value + '</dd><small>' + owner + '</small></div>').join('') +
      '</dl><div class="result-body stack"><p class="hint">' + rec.explanation + '</p>' +
      (rec.warnings.length ? '<div class="callout"><strong>Revisá antes de disparar</strong><ul>' + rec.warnings.map(text=>'<li>' + text + '</li>').join('') + '</ul></div>' : '') +
      '<dl class="params">' + others.map(([label,value,owner])=>'<div><dt>' + label + '</dt><dd>' + value + '<small>' + owner + '</small></dd></div>').join('') +
      '</dl></div></section><section class="panel">' + panelTitle('info','En el momento de la toma') +
      [['Antes de disparar',rec.checks],['Si sale oscura',rec.dark],['Si sale movida',rec.movement],['Si tiene demasiado ruido',rec.noise],['Si cambia la luz o buscás otro efecto',rec.alternative]]
        .map(([title,text],index)=>details(title,text,openTips[index] ?? index === 0)).join('') + '</section>';
  };
  update();
  root.querySelector('.jump-result').addEventListener('click',()=>{
    const title = target.querySelector('#recommendation-title');
    title.focus({preventScroll:true});
    title.scrollIntoView({block:'start'});
  });
  root.querySelector('.scenes').addEventListener('click',event=>{
    const button = event.target.closest('[data-scene]');
    if (!button) return;
    state.setup.scene = button.dataset.scene;
    root.querySelectorAll('[data-scene]').forEach(item=>item.setAttribute('aria-pressed',String(item === button)));
    app.save();
    update();
  });
  root.querySelector('.columns').addEventListener('change',event=>{
    const { name,value,checked,type } = event.target;
    if (!Object.hasOwn(state.setup,name)) return;
    if (name === 'lensId') {
      state.setup.lensId = value;
      state.setup = normalizeSetup(state.setup,state);
      app.save();
      mountAssistant(root,app);
      root.querySelector('[name=lensId]').focus();
      return;
    }
    state.setup[name] = type === 'checkbox' ? checked : name === 'focal' ? clamp(Number(value) || lens.min,lens.min,lens.max) : value;
    if (name === 'focal') event.target.value = state.setup.focal;
    app.save();
    update();
  });
  target.addEventListener('click',event=>{ if (event.target.closest('[data-save]')) app.openPresetEditor(); });
}
