/* BURIN offline cache: the app and its libraries keep working without internet.
   Source: burin-pro app/sw.js. build.py adds the parts of this release to SHELL, tools/deploy.py sets the cache number. */
const CACHE = 'burin-staging-v250';
const SHELL = ['./', './index.html', './config.js', './vendor/supabase.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon-maskable-512.png', './favicon-64.png', './fonts/burin-hand.woff2', './m/1798854397/house.js', './m/1798854397/partedit.js', './m/1798854397/palvisit.js', './m/1798854397/invlog.js', './m/1798854397/inkorder.js', './m/1798854397/mech.js', './m/1798854397/body.js', './m/1798854397/naming.js', './m/1798854397/named.js', './m/1798854397/lassomodel.js', './m/1798854397/livelay.js', './m/1798854397/maker.js', './m/1798854397/circuit.js', './m/1798854397/mindmap.js', './m/1798854397/poster.js', './m/1798854397/recall.js', './m/1798854397/moving.js', './m/1798854397/scene.js', './m/1798854397/solid.js', './m/1798854397/sketch3.js', './m/1798854397/relief.js', './m/1798854397/solidout.js', './m/1798854397/fluid.js', './m/1798854397/cas.js', './m/1798854397/sketch.js', './m/1798854397/stats.js', './m/1798854397/video.js', './m/1798854397/data.js', './m/1798854397/measure.js', './m/1798854397/geo.js', './m/1798854397/magnet.js', './m/1798854397/imgmeas.js', './m/1798854397/cite.js', './m/1798854397/work.js', './m/1798854397/search.js', './m/1798854397/toc.js', './m/1798854397/keep.js', './m/1798854397/trash.js', './m/1798854397/history.js', './m/1798854397/export.js', './m/1798854397/aipages.js', './m/1798854397/cmds.js', './m/1798854397/clean.js', './m/1798854397/ar.js', './m/1798854397/typed.js', './m/1798854397/aicheck.js', './m/1798854397/account.js', './m/1798854397/cloudset.js', './m/1798854397/quantum.js', './m/1798854397/figs.js', './m/1798854397/mols.js', './m/1798854397/animals.js', './m/1798854397/board.js', './m/1798854397/tpl.js', './m/1798854397/story.js', './m/1798854397/consent.js', './m/1798854397/openin.js', './m/1798854397/usage.js', './m/1798854397/adopt.js', './m/1798854397/aireport.js', './m/1798854397/report.js', './m/1798854397/sample.js', './m/1798854397/zorder.js', './m/1798854397/gfit.js', './m/1798854397/finder.js', './m/1798854397/tour.js', './m/1798854397/whatsnew.js', './m/1798854397/loupe.js', './m/1798854397/speak.js', './m/1798854397/liveask.js', './m/1798854397/imgen.js', './m/1798854397/recipe.js', './m/1798854397/proto.js', './m/1798854397/voice.js', './m/1798854397/pal.js', './m/1798854397/buy.js'];
/* parts of the app loaded on first use live in m/<build>/, one folder per release, so a page left open keeps
   getting the parts of its own release after a new one goes up. Older pages ask for m/<name>.js?v=<build>;
   those are kept under their plain name so they also work offline */
/* the English beyond the page (m/<build>/i18n.js) is not in SHELL: Thai users never download it. A device that has one
   gets the new release's with the rest, so English still works offline after an update */
const PART_I18N = /\/m\/\d+\/(i18n|lang(zh|lo|vi))\.js$/;
const keepEnglish = async (c) => {
  const part = SHELL.find((u) => /\/m\/\d+\//.test(u)); if (!part) return;
  /* the same for the other languages that come with the app (lang<code>.js), each only where the device already has it */
  const had = new Set();
  for (const name of await caches.keys()) if (name !== CACHE) for (const r of await (await caches.open(name)).keys()) if (PART_I18N.test(r.url)) had.add(r.url.replace(/^.*\//, ''));
  for (const f of had) await c.add(part.replace(/[a-z0-9]+\.js$/, f)).catch(() => {});
};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).then(() => keepEnglish(c).catch(() => {}))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
/* a weak network (task 2.20, switch "offline" in flags.json): an app file waits at most WAIT ms for the network, then the
   kept copy is used and the network answer still goes into the cache for next time (a new release then shows the bar
   "มีเวอร์ชันใหม่" as before). After one slow answer the other files of the same opening use the kept copy at once for
   SLOW ms. The switches (flags.json), the check for a new release and requests made with cache: 'no-store' always wait
   for the network, as before (a reload of the page does not: it is what a person does when the page seems stuck). With "offline" in flags.json (as the page last read it): network first as before */
const WAIT = 3000, SLOW = 10000;
let slowTill = 0, OFF = null;
const LIBS = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
let PAGES_OFF = false;
const offRead = (j) => { const l = j && Array.isArray(j.off) ? j.off : []; PAGES_OFF = l.indexOf('swpages') >= 0; OFF = l.indexOf('offline') >= 0; return OFF; };
/* only the app's own page falls back to the app (found 10 Dec 2026, fixed 14 Dec 2026 before the sale, switch swpages): the
   public pages (help, intro, privacy, terms, delete-account) opened for the first time on a slow network or offline became
   the app itself, so a store reviewer or a parent could get the app in place of the privacy policy */
const appPage = (u) => { const sp = new URL(self.registration.scope).pathname; return u.pathname === sp || u.pathname === sp + 'index.html'; };
const toApp = (u) => PAGES_OFF || appPage(u);
const offNow = () => (OFF !== null ? Promise.resolve(OFF) : caches.match(new URL('flags.json', self.registration.scope).href).then((m) => (m ? m.json() : null)).then(offRead, () => offRead(null)));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const lib = /(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
  /* a 3D file the app built on this device (task 9.0, m/ar.js): it has an ordinary address only here */
  if (u.origin === location.origin && /\/ar-tmp\/[\w.-]+$/.test(u.pathname)) { e.respondWith(caches.open('burin-ar').then((c) => c.match(u.origin + u.pathname)).then((m) => m || new Response('', { status: 404 }))); return; }
  /* the owner's page (task 4.5): always from the network, never kept, and never the app in its place on a slow network */
  if (u.origin === location.origin && /\/admin\.(html|webmanifest)$/.test(u.pathname)) return;
  if (u.origin === location.origin) {
    /* app files: network first so updates arrive, cache when offline */
    const fresh = r.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(u.pathname) ? fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(r);
    const part = /\/m\/(\d+\/)?[a-z0-9]+\.js$/.test(u.pathname), key = part ? u.origin + u.pathname : r;
    const kept = () => caches.match(key).then((m) => m || (part ? caches.match(r, { ignoreSearch: true }) : r.mode === 'navigate' && !toApp(u) ? null : caches.match('./index.html')));
    const net = fresh.then((res) => {
      if (!res.ok && part) return kept().then((m) => m || res);
      if (res.ok && /\/flags\.json$/.test(u.pathname)) res.clone().json().then(offRead, () => {});
      const c = res.clone(); if (res.ok && (!u.search || part)) caches.open(CACHE).then((k) => k.put(key, c)); return res;
    });
    if (r.cache === 'no-store' || /\/(flags|release)\.json$/.test(u.pathname) || /[?&]check=/.test(u.search)) { e.respondWith(net.catch(kept)); return; }
    /* the same copy kept for offline, but never another file in place of this one (only the opening page falls back to index.html) */
    const same = () => caches.match(key).then((m) => m || (part ? caches.match(r, { ignoreSearch: true }) : r.mode === 'navigate' && toApp(u) ? caches.match('./index.html') : null));
    e.waitUntil(net.catch(() => {}));
    e.respondWith(offNow().then((off) => (off ? net.catch(kept) : new Promise((give) => {
      let done = false; const one = (x) => { if (!done) { done = true; give(x); } };
      const t = setTimeout(() => same().then((m) => { if (m) { slowTill = Date.now() + SLOW; one(m); } }), Date.now() < slowTill ? 0 : WAIT);
      net.then((res) => { clearTimeout(t); if (!done) slowTill = 0; one(res); }, () => { clearTimeout(t); kept().then((m) => one(m || Response.error()), () => one(Response.error())); });
    }))));
  } else if (lib) {
    /* fixed-version libraries and fonts: cache first */
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((k) => k.put(r, c)); return res; })));
  }
});
/* after the app has opened, the page sends the libraries used most (PDF, equations, the calculator, the fonts) to keep
   for offline use, one at a time with a pause, so a device that has never opened a PDF online can open one offline.
   Only on a good connection (the page decides); stops at the first failure. Answers { warmed, left } */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function warm(list, src) {
  const c = await caches.open(CACHE); let n = 0, left = 0;
  for (let i = 0; i < list.length && i < 80; i++) {
    const href = String(list[i] || '');
    if (!LIBS.test(href) && !(PART_I18N.test(href) && href.startsWith(self.location.origin))) continue;
    if (await caches.match(href)) continue;
    let res = null;
    try { res = await fetch(href, { mode: 'cors', credentials: 'omit' }); } catch (e) { res = null; }
    if (!res) { try { res = await fetch(href, { mode: 'no-cors', credentials: 'omit' }); } catch (e) { left = list.length - i; break; } }
    if (!(res.ok || res.type === 'opaque')) continue;
    /* the fonts: the Thai and Latin files the stylesheet names come next */
    if (/fonts\.googleapis\.com\/css/.test(href) && res.type !== 'opaque') {
      const css = await res.clone().text();
      css.split('/*').forEach((b) => { if (/^\s*(thai|latin) \*\//.test(b)) (b.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g) || []).forEach((x) => list.push(x.slice(4, -1))); });
    }
    await c.put(href, res); n++;
    await sleep(250);
  }
  if (src) src.postMessage({ warmed: n, left });
}
self.addEventListener('message', (e) => { const m = e.data; if (m && Array.isArray(m.warm)) e.waitUntil(warm(m.warm.slice(), e.source)); });
