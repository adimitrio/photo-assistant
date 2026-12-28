
export function setupPwa(app) {
  let promptEvent, registration, ready = false, error = false, refreshing = false;
  const notice = document.querySelector('#update');
  const refresh = document.querySelector('#refresh');
  const offlineStatus = ()=>ready ? 'Lista para usar sin conexión en este navegador.' :
    error ? 'El navegador no pudo preparar el modo offline. Abrí la app con HTTPS o localhost.' :
    'El modo offline se prepara durante la primera visita. Mantené abierta la app hasta que esté lista.';
  const showStatus = ()=>{
    const element = document.querySelector('#offline-status');
    if (element) element.textContent = offlineStatus();
  };
  const showInstall = ()=>{
    const button = document.querySelector('#install');
    if (button) button.hidden = !promptEvent;
  };
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;showInstall();});
  window.addEventListener('appinstalled',()=>{promptEvent=null;showInstall();app.notify('Photo Assistant se instaló.');});
  if ('serviceWorker' in navigator) {
    const showUpdate = ()=>{if (registration?.waiting && navigator.serviceWorker.controller) notice.hidden=false;};
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if (refreshing) location.reload();
    });
    navigator.serviceWorker.register(new URL('../sw.js',import.meta.url),{updateViaCache:'none'}).then(worker=>{
      registration = worker;
      showUpdate();
      registration.addEventListener('updatefound',()=>{
        const installing = registration.installing;
        installing?.addEventListener('statechange',()=>{
          if (installing.state === 'installed') showUpdate();
          if (installing.state === 'redundant' && !registration.active) { error=true; showStatus(); }
        });
      });
      return navigator.serviceWorker.ready;
    }).then(()=>{ready=true;showStatus();}).catch(()=>{error=true;showStatus();});
    refresh.onclick = ()=>{
      if (!registration?.waiting) return;
      refreshing = true;
      refresh.disabled = true;
      registration.waiting.postMessage({type:'ACTIVATE_VERSION'});
    };
  } else { error=true; }
  return {
    canInstall:()=>Boolean(promptEvent),
    offlineStatus,
    async install() {
      if (!promptEvent) return;
      const event = promptEvent;
      promptEvent = null;
      showInstall();
      try { await event.prompt(); }
      catch { app.notify('Usá la opción de instalación del navegador.'); }
    }
  };
}
