const prefix = 'malla-' + self.registration.scope + '-';
const cacheName = prefix + 'v6';
const files = ['./', './index.html', './styles.css?v=planes1', './ocr.js?v=planes1', './script.js?v=planes1', './import-pdf.js?v=planes1', './catalogo-duoc.json?v=planes1', './pdf.min.js', './pdf.worker.min.js', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(url => new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(prefix) && key !== cacheName)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        try {
            const response = await fetch(req, { cache: 'no-cache' });
            if (response.ok && [...files,'./ocr-engine.js','./ocr-worker.js','./ocr-core.js'].some(file => new URL(file, self.registration.scope).href === req.url)) {
                await cache.put(req, response.clone()).catch(() => {});
            }
            return response;
        } catch {
            return await cache.match(req, {ignoreSearch:true}) ||
                (req.mode === 'navigate' ? await cache.match('./index.html') : Response.error());
        }
    })());
});
