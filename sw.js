/* 우리집 가계부 – 오프라인 캐시
 * 화면(index.html)을 고쳐 올릴 때는 아래 VERSION 숫자를 올리세요. (budget-v1 → budget-v2 …)
 * 같은 github.io 주소의 다른 앱(영어노트 등) 캐시는 건드리지 않습니다. */
const VERSION = 'budget-v3';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    try { await c.add(new Request(XLSX_URL, { mode: 'cors' })); } catch (_) { /* 엑셀 기능은 나중에 받아도 됨 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('budget-') && k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // 구글 시트 저장(POST)은 그대로 인터넷으로
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  if (same && (req.mode === 'navigate' || url.pathname.endsWith('/index.html'))) {
    e.respondWith(networkFirst(req));                    // 화면: 인터넷이 되면 최신, 안 되면 저장본
  } else if (same || req.url === XLSX_URL) {
    e.respondWith(cacheFirst(req));
  }
});

async function networkFirst(req) {
  const c = await caches.open(VERSION);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
    if (res && res.ok) c.put('index.html', res.clone());
    return res;
  } catch (_) {
    return (await c.match('index.html')) || (await c.match('./')) || Response.error();
  }
}

async function cacheFirst(req) {
  const c = await caches.open(VERSION);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) c.put(req, res.clone());
  return res;
}
