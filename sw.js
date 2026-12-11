/* BlitzBook web portal - service worker. Makes the portal installable (iPhone / iPad: Safari > Share > Add to
   Home Screen; Android / desktop Chrome: Install app) and keeps a copy of the app shell so it opens without a
   connection: the books live in the browser's storage anyway, and sync catches up when the connection is back.
   Online, every page and script still comes from the network first, so an update is picked up on the next
   open; the cached copy is only used when the network fails. The APK is never cached. */
const CACHE = 'blitzbook-shell-v141';
const SHELL = ['./', './index.html', './manifest.webmanifest', './css/app.css', './js/util.js', './js/store.js', './js/subscription.js', './js/appformat.js',
  './js/supabase.js', './js/sync.js', './js/print.js', './js/authbg.js', './js/app.js', './js/business.js', './js/features.js', './js/invoice.js', './js/ledger.js', './js/money.js', './js/currency.js', './js/reports.js', './js/bank.js', './js/gst.js', './js/migrate.js', './js/companies.js', './js/split.js', './js/licences.js', './js/professional.js', './js/annual.js','./js/hr.js', './js/aside.js', './js/procure.js', './js/inventory.js', './js/manpower.js', './js/hotel.js', './js/rental.js', './js/banquet.js', './js/restaurant.js', './js/projects.js', './js/modreports.js', './js/mail.js', './js/shortcuts.js', './js/settings.js', './js/printlayout.js', './js/customfields.js', './js/objects.js', './js/builder.js', './js/edocs.js', './js/recon.js', './js/region.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  // The APK and the app's version file are never served from the cache
  if (req.method !== 'GET' || url.origin !== self.location.origin || /\.(apk|ipa)$/i.test(url.pathname) || /app-version\.json$/.test(url.pathname)) return;
  // Always asked of the server afresh (the browser's own ten-minute copy of a script made an update invisible until
  // it ran out): 'no-cache' revalidates, so an unchanged file still costs next to nothing
  e.respondWith(fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
