
const VERSION = 'v1.0.0';
const scope = new URL(self.registration.scope);
const prefix = 'photo-assistant:' + scope.pathname + ':';
const cacheName = prefix + VERSION;
const shell = new URL('index.html',scope).href;
const resources = [
  'index.html','manifest.webmanifest','css/styles.css','data/scenes.js','data/lessons.js',
  'js/app.js','js/ui.js','js/assistant.js','js/recommendations.js','js/photography.js','js/storage.js',
  'js/simulator.js','js/diagnostic.js','js/exif.js','js/learning.js','js/calculators.js','js/equipment.js','js/favorites.js','js/pwa.js',
  'assets/icons/app.svg','assets/icons/ui.svg','assets/icons/icon-192.png','assets/icons/icon-512.png',
  'assets/icons/maskable-512.png','assets/icons/apple.png','assets/images/patagonia.jpg'
];
const urls = new Set(resources.map(path=>new URL(path,scope).href));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('message',event=>{
  if (event.data?.type === 'ACTIVATE_VERSION') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys = await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(prefix) && key !== cacheName).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  url.search = '';
  url.hash = '';
  const isShell = request.mode === 'navigate' && (url.pathname === scope.pathname || url.href === shell);
  if (!isShell && !urls.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(isShell ? shell : url.href) ?? fetch(request)));
});
