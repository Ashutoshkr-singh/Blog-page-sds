// Offline fallback only. Pages always come from the network; when the network is gone,
// the not-found page (with its game) is shown in "offline" mode instead of the browser's error.
const CACHE = 'sds-offline-10';
const FILES = ['404.html', 'tokens/palette.css', 'tokens/brand.css', 'tokens/roles.css', 'tokens/type.css', 'tokens/spacing.css', 'tokens/motion.css',
  'css/site.css?v=16', 'css/article.css?v=33', 'css/lost.css?v=6', 'js/theme.js?v=7', 'js/lost.js?v=6'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).catch(async () => {
      const page = await caches.match('404.html');
      if (!page) return Response.error();
      // the page reads "why" from its URL; an offline request keeps its own URL, so tell it here
      const html = (await page.text()).replace('<body class="lost-page">', '<body class="lost-page" data-why="offline">');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }));
    return;
  }
  // the offline page's own files: network first, cached copy if that fails
  const u = new URL(r.url);
  if (u.origin === location.origin) e.respondWith(fetch(r).catch(() => caches.match(r).then(m => m || Response.error())));
});
