// Service worker: makes the game work offline (car rides!) and load instantly.
// Strategy: answer from the cache at once and refresh the cache in the
// background ("stale-while-revalidate"), so a new version arrives on the
// visit after it was published. Bump VERSION when a release must not mix
// old and new files.
const VERSION = 'my-dino-v1';
const CORE = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png',
  'vendor/three.min.js', 'vendor/qrcode.mjs',
  'src/main.js', 'src/game.js', 'src/three.js',
  'src/dino/actor.js', 'src/dino/build.js', 'src/dino/emotes.js', 'src/dino/meshbuilder.js', 'src/dino/model.js',
  'src/dino/outfits.js', 'src/dino/skin.js', 'src/dino/species.js',
  'src/engine/audio.js', 'src/engine/i18n.js', 'src/engine/mic.js', 'src/engine/save.js', 'src/engine/speech.js',
  'src/scenes/reward.js', 'src/ui/hud.js', 'src/ui/icons.js',
  'src/world/decor.js', 'src/world/fx.js', 'src/world/items.js', 'src/world/props.js', 'src/world/world.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const fresh = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  })());
});
