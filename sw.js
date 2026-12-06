/* 简拼 Service Worker（根目录版）—— 必须与 index.html 放在同一目录，
   作用域才能覆盖整个站点；放在 assets/ 下的 SW 只能管 assets/ 目录，
   拦截不到主页导航请求，离线打开必然失败。
   策略：安装时预缓存全部应用文件；导航请求缓存优先、联网时后台更新；
   静态资源缓存优先并回填。首次联网打开一次后，断网可正常打开使用。 */
var CACHE = 'jianpin-v6';
var APP = new URL('./', self.location.href).href;
var INDEX = new URL('index.html', APP).href;
var PRECACHE = [
  '',
  'index.html',
  'assets/manifest.webmanifest',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-512.png',
  'assets/icon-180.png?v=3',
  'assets/icon-192.png?v=3',
  'assets/icon-512.png?v=3',
  'assets/icon-maskable-512.png?v=3',
  'assets/sw.js',
  'sw.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.allSettled(PRECACHE.map(function (u) {
        return c.add(new URL(u, APP).href);
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  // 页面导航：缓存优先（断网直接打开），联网成功时顺手更新缓存的主页副本
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match(INDEX, { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(INDEX, copy); });
          }
          return res;
        }).catch(function () {
          if (hit) return hit;
          throw new Error('offline and not cached');
        });
        return hit || net;
      })
    );
    return;
  }
  // 静态资源：缓存优先，未命中联网并回填缓存
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && new URL(req.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
