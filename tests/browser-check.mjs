
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { serve } from '../tools/serve.mjs';

const executable = process.env.PHOTO_BROWSER || (process.platform === 'win32'
  ? 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe' : 'chromium');
const temporary = resolve(tmpdir());
const profile = await mkdtemp(join(temporary,'photo-assistant-test-'));
const output = resolve('test-results');
await mkdir(output,{recursive:true});
const browser = spawn(executable,[
  '--headless=new','--remote-debugging-pipe','--no-first-run','--no-default-browser-check',
  '--disable-background-networking','--disable-component-update','--disable-gpu',
  '--user-data-dir=' + profile,'about:blank'
],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
const pending = new Map();
const errors = [];
let serial = 0, session, buffer = '';
browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data',data=>{
  buffer += data;
  let end;
  while ((end = buffer.indexOf('\0')) !== -1) {
    const message = JSON.parse(buffer.slice(0,end));
    buffer = buffer.slice(end+1);
    if (message.id) {
      const ticket = pending.get(message.id);
      if (!ticket) continue;
      pending.delete(message.id);
      if (message.error) ticket.reject(new Error(message.error.message));
      else ticket.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) errors.push(message.params.response.url + ' → ' + message.params.response.status);
  }
});
browser.on('error',error=>{ for (const ticket of pending.values()) ticket.reject(error); pending.clear(); });
browser.on('exit',()=>{ for (const ticket of pending.values()) ticket.reject(new Error('Brave cerró durante la prueba.')); pending.clear(); });
for (const stream of [browser.stdio[3],browser.stdio[4]]) stream.on('error',()=>{});

function command(method,params = {}, page = session) {
  return new Promise((resolve,reject)=>{
    const id = ++serial;
    const timer = setTimeout(()=>{pending.delete(id);reject(new Error('Tiempo agotado en ' + method));},12000);
    pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});
    browser.stdio[3].write(JSON.stringify({id,method,params,sessionId:page ?? undefined}) + '\0');
  });
}
async function script(expression) {
  const result = await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}
async function until(expression, attempts = 100) {
  for (let trial=0;trial<attempts;trial++) {
    if (await script(expression).catch(()=>false)) return;
    await delay(60);
  }
  throw new Error('No se cumplió ' + expression);
}
const click = selector=>script('document.querySelector(' + JSON.stringify(selector) + ').click()');
const fill = (selector,value,type = 'change')=>script('(() => {const el=document.querySelector(' + JSON.stringify(selector) +
  '); el.value=' + JSON.stringify(String(value)) + '; el.dispatchEvent(new Event(' + JSON.stringify(type) + ',{bubbles:true}));})()');
const textOf = selector=>script('document.querySelector(' + JSON.stringify(selector) + ').textContent');
async function route(page) {
  await click('nav a[href="#' + page + '"]');
  await until('document.querySelector("nav a[aria-current=page]").hash === "#' + page + '"');
}
async function screen(name) {
  const screenshot = await command('Page.captureScreenshot',{format:'png'});
  await writeFile(join(output,name + '.png'),Buffer.from(screenshot.data,'base64'));
}
const server = serve({port:0,prefix:'/photo-assistant/'});
const originalSw = await readFile(new URL('../sw.js',import.meta.url),'utf8');
const handler = server.listeners('request')[0];
let nextVersion = false;
server.removeListener('request',handler);
server.on('request',(request,response)=>{
  if (nextVersion && request.url === '/photo-assistant/sw.js') {
    response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-cache'});
    response.end(originalSw.replace(/const VERSION = '[^']+';/,"const VERSION = 'test-update';"));
  } else handler(request,response);
});
try {
  if (!server.listening) await once(server,'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + '/photo-assistant/';
  const { targetId } = await command('Target.createTarget',{url:'about:blank'},null);
  ({sessionId:session} = await command('Target.attachToTarget',{targetId,flatten:true},null));
  await command('Runtime.enable');
  await command('Page.enable');
  await command('Network.enable');
  await command('Page.navigate',{url});
  await until('document.querySelectorAll(".scene").length === 16 && !!navigator.serviceWorker.controller');
  assert.match(await textOf('#recommendation-title'),/Prioridad de apertura/);
  await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1040,deviceScaleFactor:1,mobile:false});
  await screen('asistente-escritorio');
  for (const width of [360,390,430,768,1440]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<600});
    for (const page of ['asistente','simulador','diagnostico','aprender','equipo']) {
      await route(page);
      assert.ok(await script('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),page + ' desborda a ' + width + ' px');
    }
    if (width === 390) {await route('asistente');await screen('asistente-390');}
  }
  await route('asistente');
  await click('[data-scene=concert]');
  await fill('[name=light]','night');
  assert.match(await textOf('#recommendation-title'),/Exposición manual/);
  await click('[data-save]');
  await fill('#dialog [name=name]','Ensayo de recital');
  await click('#dialog form button');
  await until('document.querySelector("#dialog").textContent.includes("Ensayo de recital")');
  await click('#dialog .list-card [data-action=favorite]');
  await click('#dialog [data-filter=favorites]');
  assert.equal(await script('document.querySelectorAll("#dialog .list-card").length'),1);
  await click('#dialog .list-card [data-action=duplicate]');
  assert.equal(await script('document.querySelectorAll("#dialog .list-card").length'),2);
  await click('#dialog .list-card:nth-last-of-type(1) [data-action=edit]');
  await fill('#dialog [name=name]','Copia editada');
  await fill('#dialog [name=light]','cloudy');
  await click('#dialog form button');
  await until('document.querySelector("#dialog").textContent.includes("Copia editada")');
  assert.match(await textOf('#dialog .list-card:nth-last-of-type(1)'),/Día nublado/);
  await click('#dialog .list-card:nth-last-of-type(1) [data-action=delete]');
  await click('#dialog [data-confirm]');
  assert.equal(await script('document.querySelectorAll("#dialog .list-card").length'),1);
  const downloadPath = join(profile,'downloads');
  await mkdir(downloadPath);
  await command('Browser.setDownloadBehavior',{behavior:'allow',downloadPath},null);
  await click('#dialog [data-action=export]');
  const exportedPath = join(downloadPath,'photo-assistant-presets.json');
  let exported;
  for (let attempt=0;attempt<60;attempt++) {
    try { exported = JSON.parse(await readFile(exportedPath,'utf8')); break; }
    catch { await delay(50); }
  }
  assert.ok(exported?.presets.some(item=>item.name === 'Ensayo de recital' && item.favorite));
  await script('(() => {const input=document.querySelector("#import-file");const transfer=new DataTransfer();transfer.items.add(new File([' +
    JSON.stringify(JSON.stringify(exported)) + '],"presets.json",{type:"application/json"}));input.files=transfer.files;input.dispatchEvent(new Event("change"));})()');
  await until('document.querySelectorAll("#dialog .list-card").length === 18');
  await click('#dialog [data-action=apply]');
  assert.match(await textOf('#recommendation-title'),/Exposición manual/);
  await route('equipo');
  await click('[data-collection=lenses] [data-action=add]');
  for (const [key,value] of Object.entries({brand:'Prueba',model:'35 mm f/4',min:35,max:35,wide:4,tele:4,closed:8})) await fill('#dialog [name=' + key + ']',value);
  await click('#dialog form button.primary');
  await until('document.querySelector("[data-collection=lenses]").textContent.includes("35 mm f/4")');
  await click('[data-collection=lenses] [data-action=use]');
  await route('asistente');
  assert.equal(await script('document.querySelector("[name=focal]").value'), '35');
  await route('simulador');
  assert.match(await textOf('#sim-lens'),/Prueba/);
  await until('document.querySelector("#current").getContext("2d").getImageData(200,170,1,1).data[3] > 0');
  assert.ok(await script('document.querySelector("#current").getContext("2d").getImageData(200,170,1,1).data.slice(0,3).some(x=>x>10)'));
  await click('#example');
  assert.equal(await textOf('#out-a'),'f/8');
  assert.equal(await textOf('#out-i'),'100');
  assert.ok(await script('!document.querySelector("#previous").hidden'));
  await click('[name=lock-a]');
  await click('[name=equivalent]');
  await fill('#sim-t',20,'input');
  assert.equal(await textOf('#out-a'),'f/8');
  assert.match(await textOf('#sim-feedback'),/equivalente/);
  await click('#reset');
  assert.equal(await textOf('#out-a'),'f/5,6');
  const originalExposure = await script('[...document.querySelectorAll(".sim-control output")].map(node=>node.textContent).join("|")');
  await click('#equivalent');
  assert.match(await textOf('#sim-feedback'),/Brillo equivalente/);
  assert.notEqual(await script('[...document.querySelectorAll(".sim-control output")].map(node=>node.textContent).join("|")'),originalExposure);
  await click('#reset');
  await screen('simulador-escritorio');
  await route('diagnostico');
  await fill('[name=issue]','noise');
  await fill('[name=iso]','6400');
  await click('#diagnostic-form button');
  assert.match(await textOf('#diagnostic-output'),/ISO 6400/);
  await route('aprender');
  await click('[data-topic=modes]');
  assert.match(await textOf('details[open] summary'),/^A /);
  await click('[data-topic=sony]');
  assert.equal(await script('document.querySelectorAll("#lesson-content a").length'),10);
  await click('[data-topic=calc]');
  assert.match(await textOf('#calc-output'),/Hiperfocal/);
  await fill('[name=tool]','nd');
  assert.match(await textOf('#calc-output'),/0,512/);
  await click('#settings');
  await fill('#dialog [name=format]','RAW + JPEG');
  assert.match(await textOf('#offline-status'),/Lista para usar/);
  await click('#dialog [data-close]');
  const manifest = await command('Page.getAppManifest');
  assert.equal(JSON.parse(manifest.data).display,'standalone');
  assert.equal(manifest.errors.length,0);
  const installability = await command('Page.getInstallabilityErrors');
  assert.deepEqual(installability.installabilityErrors,[]);
  nextVersion = true;
  await script('navigator.serviceWorker.getRegistration().then(registration => registration.update()).then(() => true)');
  await until('!document.querySelector("#update").hidden');
  await script('window.beforeTestUpdate = true');
  await click('#refresh');
  await until('caches.keys().then(keys=>keys.some(key=>key.endsWith(":test-update")) && !keys.some(key=>key.endsWith(":v1.0.0")))');
  await until('!window.beforeTestUpdate && document.querySelector("nav a[aria-current=page]") !== null && !!navigator.serviceWorker.controller');
  assert.equal(await script('JSON.parse(localStorage.getItem("photo-assistant-v1")).format'),'RAW + JPEG');
  assert.equal(await script('JSON.parse(localStorage.getItem("photo-assistant-v1")).setup.focal'),35);
  await command('Network.clearBrowserCache');
  assert.ok(await script('caches.match(new URL("index.html",location.href)).then(Boolean)'));
  await new Promise(resolve=>server.close(resolve));
  await assert.rejects(fetch(url + 'sw.js'));
  const offlinePage = await command('Page.navigate',{url:url + 'index.html#simulador'});
  assert.equal(offlinePage.errorText,undefined);
  await until('document.querySelector("#current")?.getContext("2d").getImageData(200,170,1,1).data[3] > 0');
  await route('asistente');
  assert.match(await textOf('#recommendation'),/RAW \+ JPEG/);
  assert.deepEqual(errors,[]);
  console.log('Brave: navegación, 360/390/430/768/1440 px, simulador, diagnóstico, inventario, calculadoras, presets JSON, persistencia, instalación, caché, actualización y recarga offline aprobados.');
} finally {
  server.close();
  if (browser.exitCode === null && browser.pid) {
    await command('Browser.close',{},null).catch(()=>browser.kill());
    if (browser.exitCode === null) await Promise.race([once(browser,'exit'),delay(2000)]);
  }
  if (profile.startsWith(temporary+sep+'photo-assistant-test-')) await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
