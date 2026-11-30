// CocoaBuy service worker: lets the app open without internet.
// index.html is always fetched from the network first, so updates arrive automatically.
const V = 'cocoabuy-v96';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

const FB = ['app','auth','firestore'].map(n => 'https://www.gstatic.com/firebasejs/10.12.2/firebase-' + n + '-compat.js');
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE).then(() => Promise.all(FB.map(u => fetch(u, {mode:'no-cors'}).then(r => c.put(u, r)).catch(() => {}))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  // Firebase scripts: keep a copy so the app can start offline
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    e.respondWith(
      caches.open(V).then(c => c.match(r).then(hit => hit || fetch(r).then(x => {
        if (x && (x.ok || x.type === 'opaque')) c.put(r, x.clone());
        return x;
      })))
    );
    return;
  }

  if (u.origin !== location.origin) return;   // everything else: normal network
  if (u.pathname.startsWith('/api/')) return;  // live price: never cached here

  // This site's own files: network first, saved copy when offline
  e.respondWith(
    fetch(r).then(x => {
      if (x.ok) { const copy = x.clone(); caches.open(V).then(c => c.put(r, copy)); }
      return x;
    }).catch(() => caches.match(r).then(hit => hit || caches.match('index.html')))
  );
});
