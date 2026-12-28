
import { mountAssistant, normalizeSetup } from './assistant.js';
import { mountSimulator } from './simulator.js';
import { mountDiagnostic } from './diagnostic.js';
import { mountLearning } from './learning.js';
import { mountEquipment } from './equipment.js';
import { openPresetEditor, openPresets } from './favorites.js';
import { loadState, saveState } from './storage.js';
import { setupPwa } from './pwa.js';
import { icon, esc, select } from './ui.js';

const pages = {
  asistente:['Asistente','camera',mountAssistant], simulador:['Simulador','sliders',mountSimulator],
  diagnostico:['Diagnóstico','activity',mountDiagnostic], aprender:['Aprender','book',mountLearning],
  equipo:['Mi equipo','bag',mountEquipment]
};
const main = document.querySelector('#main');
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#dialog');
const modalContent = document.querySelector('#dialog-content');
const toast = document.querySelector('#toast');
let page, toastTimer;
const state = loadState();
state.setup = normalizeSetup(state.setup,state);

const app = {
  state,
  openPresetEditor:()=>openPresetEditor(app),
  save() {
    if (!saveState(state)) app.notify('El navegador no pudo guardar los cambios locales.');
  },
  notify(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(()=>{toast.hidden = true;},3600);
  },
  go(target) {
    if (location.hash === '#' + target) app.render();
    else location.hash = target;
  },
  render(focus = false) {
    const route = location.hash.slice(1);
    page = Object.hasOwn(pages,route) ? route : page ?? 'asistente';
    pages[page][2](main,app);
    nav.querySelectorAll('a').forEach(link=>{
      if (link.hash === '#' + page) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    document.title = pages[page][0] + ' · Photo Assistant';
    if (focus) {
      window.scrollTo(0,0);
      main.focus({preventScroll:true});
    }
  },
  modal(title,html,bind) {
    modalContent.innerHTML = '<div class="stack"><div class="dialog-head"><h2 id="dialog-title">' + esc(title) +
      '</h2><button type="button" class="icon-button" aria-label="Cerrar" data-close>' + icon('close') + '</button></div>' + html + '</div>';
    modalContent.querySelector('[data-close]').onclick = ()=>app.closeModal();
    bind?.(modalContent);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    (modalContent.querySelector('form input, form select') ?? modalContent.querySelector('[data-close]')).focus({preventScroll:true});
  },
  closeModal() { if (dialog.open) dialog.close(); },
  confirm(title,message,accept,cancel = ()=>app.closeModal()) {
    app.modal(title,'<p>' + esc(message) + '</p><div class="actions"><button type="button" data-cancel>Cancelar</button>' +
      '<button type="button" class="primary" data-confirm>Eliminar</button></div>',content=>{
      content.querySelector('[data-cancel]').onclick = cancel;
      content.querySelector('[data-confirm]').onclick = ()=>{ app.closeModal(); accept(); };
      content.querySelector('[data-close]').onclick = cancel;
    });
  }
};

const pwa = setupPwa(app);
nav.innerHTML = Object.entries(pages).map(([route,[label,glyph]])=>'<a href="#' + route + '">' + icon(glyph) + '<span>' + label + '</span></a>').join('');
document.querySelector('#favorites').innerHTML = icon('star');
document.querySelector('#settings').innerHTML = icon('settings');
document.querySelector('#favorites').onclick = ()=>openPresets(app);
document.querySelector('#settings').onclick = ()=>app.modal('Ajustes','<div class="stack">' +
  select('format','Formato de captura sugerido',[['RAW','RAW'],['JPEG','JPEG'],['RAW + JPEG','RAW + JPEG']],state.format) +
  '<div><h3>Instalar Photo Assistant</h3><p class="hint">En Android, abrí el menú del navegador y elegí Agregar a la pantalla principal o Instalar. ' +
  'En iPhone, abrí Safari, tocá Compartir y elegí Agregar a inicio.</p></div>' +
  '<button type="button" class="primary" id="install" ' + (pwa.canInstall() ? '' : 'hidden') + '>Instalar aplicación</button>' +
  '<div><h3>Uso sin conexión</h3><p class="hint" id="offline-status">' + pwa.offlineStatus() + '</p></div></div>',content=>{
    content.querySelector('[name=format]').addEventListener('change',event=>{
      state.format = event.target.value;
      app.save();
      app.render();
    });
    content.querySelector('#install').onclick = ()=>pwa.install();
  });
window.addEventListener('hashchange',()=>{ if (location.hash !== '#main') app.render(true); });
app.render();
