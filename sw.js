// v156：網頁版已下架。這個 service worker 只做一件事：清掉舊快取、自己註銷，讓舊使用者看到新的介紹頁。
const CACHE = 'ddn-v156';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.map(k => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.claim())
  );
});
