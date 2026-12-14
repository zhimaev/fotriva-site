


 

var CACHE = 'fotriva-web-v3';
var SHELL = [
  './',
  './app.html',
  './manifest.webmanifest',
  './assets/style.css?v=6',
  './assets/app.css?v=10',
  './assets/app-icons.js?v=9',
  './assets/web-policy.js?v=2',
  './assets/license.js?v=1',
  './assets/licenses.js?v=1',
  './assets/app.js?v=10',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-180.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function remember(request, response) {
  if (response && response.status === 200 && response.type === 'basic') {
    var copy = response.clone();
    caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
  }
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;  

  var isNavigation = request.mode === 'navigate';
  var isIcon = /\.(png|svg|ico)$/i.test(url.pathname);

  if (isIcon) {
     
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then(function (hit) {
        return hit || fetch(request).then(function (response) {
          remember(request, response);
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(function (response) {
        remember(request, response);
        if (isNavigation) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put('./app.html', copy); });
        }
        return response;
      })
      .catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('./app.html');
        });
      })
  );
});
