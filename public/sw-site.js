/* ChessMed website: runs in the visitor's browser behind the pages.
   Pages always come from the internet, so a new version shows at once (the earlier one showed a saved, old copy first).
   Without internet the last saved page opens. Served as /sw.js by server.ts. */
const PAGE = 'cm-page-1', FILES = 'cm-files-1', NOTE = 'cm-note';
const OLD_COPY = /-precache-/;                                  // the saved copies of the earlier versions
const TOURNAMENT = /^\/tournament\/(?!admin\/?$)[^/]+\/?$/;

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(noteOldCopy()); });
async function noteOldCopy() {
  if (!(await caches.keys()).some((n) => OLD_COPY.test(n))) return;
  const note = await caches.open(NOTE);
  if (!(await note.match('/old'))) await note.put('/old', new Response(String(Date.now())));
}

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await self.clients.claim();
  const note = await caches.open(NOTE);
  if (!(await note.match('/old')) || (await note.match('/reloaded'))) return;
  await note.put('/reloaded', new Response('1'));
  // A tournament link opened from the old copy says "page not found": open it again, once, from the internet.
  for (const c of await self.clients.matchAll({ type: 'window' }))
    if (TOURNAMENT.test(new URL(c.url).pathname)) c.navigate(c.url).catch(() => {}); // not awaited: it needs this step finished
})()));

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || r.headers.has('range')) return;
  if (r.mode === 'navigate') {
    if (r.destination === 'document' && !/^\/(api|__)\//.test(u.pathname)) e.respondWith(page(e));
  } else if (u.pathname.startsWith('/assets/')) e.respondWith(file(r, e)); // their names change with every version
});

async function page(e) {
  try {
    const res = await fetch(e.request);
    if (res.ok && /text\/html/.test(res.headers.get('content-type') || '')) {
      const copy = res.clone();
      e.waitUntil((async () => { await (await caches.open(PAGE)).put('/page', copy); await dropOldCopy(); })().catch(() => {}));
    }
    return res;
  } catch (err) {
    const saved = await (await caches.open(PAGE)).match('/page');
    if (saved) return saved;
    throw err;
  }
}
async function file(r, e) {
  const hit = await caches.match(r); // also finds files of an old page that is still open
  if (hit) return hit;
  const res = await fetch(r);
  if (res.status === 200 && !/text\/html/.test(res.headers.get('content-type') || '')) {
    const copy = res.clone();
    e.waitUntil((async () => {
      const c = await caches.open(FILES); await c.put(r, copy);
      const all = await c.keys(); if (all.length > 120) for (const k of all.slice(0, all.length - 90)) await c.delete(k);
    })().catch(() => {}));
  }
  return res;
}
/** The old copies (about 17 MB) go a day later, when no page opened from them is likely to be in use. */
async function dropOldCopy() {
  const note = await caches.open(NOTE), old = await note.match('/old');
  if (!old || Date.now() - Number(await old.text()) < 24 * 3600 * 1000) return;
  for (const n of await caches.keys()) if (OLD_COPY.test(n)) await caches.delete(n);
  await note.delete('/old');
}
