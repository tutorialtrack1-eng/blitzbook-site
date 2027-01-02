/* BlitzBook web portal - service worker. Makes the portal installable (iPhone / iPad: Safari > Share > Add to
   Home Screen; Android / desktop Chrome: Install app) and keeps a copy of the app shell so it opens without a
   connection: the books live in the browser's storage anyway, and sync catches up when the connection is back.
   Online, every page and script still comes from the network first, so an update is picked up on the next
   open; the cached copy is only used when the network fails. The APK is never cached. */
const CACHE = 'blitzbook-shell-v290';
// Shown when the portal cannot be fetched and no copy of it is kept in this browser yet
const DOWN = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BlitzBook</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#1E1B4B;padding:16px">' +
  '<div style="background:#fff;border-radius:20px;padding:26px 22px;max-width:420px;text-align:center"><h1 style="font-size:21px;margin:0 0 8px">BlitzBook cannot be reached</h1><p style="color:#55606d;font-size:14px;line-height:1.5;margin:0 0 16px">Check the internet connection and try again. If the problem continues, write to <a href="mailto:info@blitzbook.co.in">info@blitzbook.co.in</a>.</p>' +
  '<a href="./" style="display:block;text-decoration:none;color:#fff;font-weight:700;padding:13px;border-radius:14px;background:#4F46E5">Try again</a></div></body></html>';
const SHELL = ['./', './index.html', './manifest.webmanifest', './css/app.css', './js/util.js', './js/store.js', './js/subscription.js', './js/appformat.js',
  './js/supabase.js', './js/sync.js', './js/print.js', './js/authbg.js', './js/app.js', './js/business.js', './js/features.js', './js/invoice.js', './js/ledger.js', './js/money.js', './js/currency.js', './js/reports.js', './js/bank.js', './js/gst.js', './js/migrate.js', './js/companies.js', './js/split.js', './js/licences.js', './js/professional.js', './js/annual.js','./js/hr.js', './js/aside.js', './js/districts.js', './js/training.js', './js/traingst2.js', './js/traingstx.js', './js/traingstf.js', './js/trainmca.js', './js/trainledger.js', './js/trainitax.js', './js/trainitax2.js', './js/traintds.js', './js/traintdsf.js', './js/train26as.js', './js/trainfastds.js', './js/traincomp.js', './js/trainitc.js', './js/trainpf.js', './js/trainpff.js', './js/traincos.js', './js/bizdash.js', './js/roledash.js', './js/trainfolio.js', './js/helpdesk.js', './js/bell.js', './js/procure.js', './js/inventory.js', './js/production.js', './js/manpower.js', './js/hotel.js', './js/rental.js', './js/banquet.js', './js/restaurant.js', './js/projects.js', './js/modreports.js', './js/mail.js', './js/shortcuts.js', './js/settings.js', './js/printlayout.js', './js/customfields.js', './js/objects.js', './js/builder.js', './js/edocs.js', './js/recon.js', './js/region.js',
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
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html').then(page => page || new Response(DOWN, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })) : Response.error()))));
});
