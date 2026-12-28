/* global self, clients */
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(clients.claim()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname !== '/') return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html>
    <html lang="ms"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>QPM</title><style>html{color-scheme:light dark}body{font:1rem/1.6 system-ui;max-width:28rem;margin:16vh auto;padding:1.25rem}a{color:inherit}</style>
    <main><h1>QPM</h1><p>Tiada sambungan internet. Sambung semula untuk membuka koleksi bacaan.</p><a href="/">Cuba lagi</a></main></html>`, {
    status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })));
});
