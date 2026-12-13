// محوّل PDF — يعمل بدون إنترنت + يستقبل الصور من قائمة المشاركة
// عند تعديل أي ملف في التطبيق: غيّر رقم الإصدار هنا ليتحدّث عند الجميع
const VERSION = 'pdf-app-v2';
const INBOX = 'shared-inbox';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'lib/pdf-lib.min.js',
  'lib/pdf.min.js',
  'lib/pdf.worker.min.js',
  'lib/Sortable.min.js',
  'fonts/ar-400.woff2', 'fonts/ar-600.woff2', 'fonts/ar-700.woff2',
  'fonts/la-400.woff2', 'fonts/la-600.woff2', 'fonts/la-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== INBOX).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function receiveShare(request) {
  try {
    const form = await request.formData();
    const files = form.getAll('files').filter(f => f && typeof f === 'object' && f.size);
    if (files.length) {
      const inbox = await caches.open(INBOX);
      const stamp = Date.now();
      await Promise.all(files.map((f, i) => inbox.put(
        `./__inbox/${stamp}-${String(i).padStart(4, '0')}`,
        new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || ('file-' + (i + 1))) } })
      )));
    }
  } catch (err) { /* نكمل إلى التطبيق على أي حال */ }
  return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(hit => {
      if (hit) return hit;
      return fetch(req).catch(() => req.mode === 'navigate' ? caches.match('./', { cacheName: VERSION }) : Response.error());
    })
  );
});
