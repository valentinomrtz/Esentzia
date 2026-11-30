/* Service worker de Esentzia (manual, sin dependencias). Ver README, sección PWA.
 * - Navegaciones HTML: red primero; si falla, la última versión cacheada; si no, /offline.
 * - /_next/static/*: caché primero (los nombres llevan hash).
 * - Miniaturas (/_next/image y Supabase Storage): caché primero con clave SIN ?token=.
 * Nunca se cachean POST (Server Actions), /auth/*, ni respuestas que no sean 200. */
"use strict";

var VERSION = "v1";
var CACHE_SHELL = "esentzia-shell-" + VERSION;
var CACHE_PAGES = "esentzia-pages-" + VERSION;
var CACHE_STATIC = "esentzia-static-" + VERSION;
var CACHE_THUMBS = "esentzia-thumbs-" + VERSION;
var CURRENT = [CACHE_SHELL, CACHE_PAGES, CACHE_STATIC, CACHE_THUMBS];
var SHELL_URLS = ["/offline", "/icons/icon-192.png", "/icons/apple-touch-icon.png"];
var MAX_PAGES = 60;
var MAX_THUMBS = 200;
var THUMB_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
var STAMP = "x-sw-cached-at";

/** Quita el parámetro `token` (JWT de la URL firmada) y devuelve la URL, o null. */
function stripToken(raw, base) {
  var u;
  try {
    u = new URL(raw, base);
  } catch {
    return null;
  }
  u.searchParams.delete("token");
  u.hash = "";
  return u;
}

function isStorageUrl(u) {
  return /\.supabase\.co$/.test(u.hostname) && u.pathname.indexOf("/storage/v1/object/") === 0;
}

/**
 * Clave de caché de una miniatura, sin `token`; null si la URL no es una miniatura.
 * Cubre `/_next/image?url=<URL firmada>&w=&q=` y la URL directa de Supabase Storage.
 */
function normalizeCacheKey(rawUrl, origin) {
  var u = stripToken(rawUrl, origin || "https://esentzia.invalid");
  if (!u) return null;
  if (u.pathname === "/_next/image") {
    var inner = u.searchParams.get("url");
    if (!inner) return null;
    var iu = stripToken(inner, u.origin);
    if (!iu || !isStorageUrl(iu)) return null;
    var keyParams = new URLSearchParams();
    keyParams.set("url", iu.origin + iu.pathname);
    keyParams.set("w", u.searchParams.get("w") || "");
    keyParams.set("q", u.searchParams.get("q") || "");
    return u.origin + "/_next/image?" + keyParams.toString();
  }
  if (isStorageUrl(u)) return u.origin + u.pathname;
  return null;
}

function isCacheablePage(url, response) {
  return (
    response.status === 200 &&
    !response.redirected &&
    url.pathname !== "/login" &&
    url.pathname.indexOf("/auth/") !== 0 &&
    url.pathname !== "/offline"
  );
}

function trim(cache, max) {
  return cache.keys().then(function (keys) {
    var extra = keys.length - max;
    return Promise.all(
      keys.slice(0, Math.max(0, extra)).map(function (k) {
        return cache.delete(k);
      }),
    );
  });
}

function stamped(response) {
  var headers = new Headers(response.headers);
  headers.set(STAMP, String(Date.now()));
  return response.blob().then(function (body) {
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: headers,
    });
  });
}

function isFresh(response) {
  var at = Number(response.headers.get(STAMP));
  return !at || Date.now() - at < THUMB_MAX_AGE_MS;
}

var FALLBACK_HTML =
  "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>" +
  "<body style='background:#0f0d0b;color:#f3eee4;font-family:sans-serif;padding:2rem'>" +
  "<h1>Sin conexión</h1><p>Vuelve a intentarlo cuando tengas red.</p>";

if (typeof self !== "undefined" && typeof ServiceWorkerGlobalScope !== "undefined") {
  /** /offline solo se guarda si la respuesta es real (sin sesión el proxy redirige a /login). */
  var ensureOffline = function () {
    return caches
      .open(CACHE_SHELL)
      .then(function (cache) {
        return cache.match("/offline").then(function (hit) {
          if (hit) return;
          return fetch("/offline", { redirect: "manual" }).then(function (r) {
            if (r.status === 200) return cache.put("/offline", r);
          });
        });
      })
      .catch(function () {});
  };

  var handleNavigation = function (event, req, url) {
    return fetch(req).then(
      function (res) {
        if (isCacheablePage(url, res)) {
          var copy = res.clone();
          event.waitUntil(
            caches
              .open(CACHE_PAGES)
              .then(function (c) {
                return c.put(url.pathname + url.search, copy).then(function () {
                  return trim(c, MAX_PAGES);
                });
              })
              .then(ensureOffline)
              .catch(function () {}),
          );
        }
        return res;
      },
      function () {
        return caches
          .open(CACHE_PAGES)
          .then(function (c) {
            return c.match(url.pathname + url.search);
          })
          .then(function (hit) {
            return hit || caches.match("/offline", { cacheName: CACHE_SHELL });
          })
          .then(function (hit) {
            return (
              hit ||
              new Response(FALLBACK_HTML, {
                status: 503,
                headers: { "Content-Type": "text/html; charset=utf-8" },
              })
            );
          });
      },
    );
  };

  var cacheFirst = function (cacheName, req, keyReq, max, expires) {
    return caches.open(cacheName).then(function (cache) {
      return cache.match(keyReq).then(function (hit) {
        if (hit && (!expires || isFresh(hit))) return hit;
        return fetch(req).then(
          function (res) {
            if (res.status !== 200) return res; // nunca cachear errores ni opacas
            var store = expires ? stamped(res.clone()) : Promise.resolve(res.clone());
            store
              .then(function (r) {
                return cache.put(keyReq, r);
              })
              .then(function () {
                return max ? trim(cache, max) : undefined;
              })
              .catch(function () {});
            return res;
          },
          function (err) {
            if (hit) return hit; // caducada, pero mejor que nada sin conexión
            throw err;
          },
        );
      });
    });
  };

  self.addEventListener("install", function (event) {
    event.waitUntil(
      caches
        .open(CACHE_SHELL)
        .then(function (cache) {
          return Promise.all(
            SHELL_URLS.map(function (url) {
              return fetch(url, { redirect: "manual" })
                .then(function (r) {
                  if (r.status === 200) return cache.put(url, r);
                })
                .catch(function () {});
            }),
          );
        })
        .then(function () {
          return self.skipWaiting();
        }),
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      caches
        .keys()
        .then(function (names) {
          return Promise.all(
            names
              .filter(function (n) {
                return n.indexOf("esentzia-") === 0 && CURRENT.indexOf(n) === -1;
              })
              .map(function (n) {
                return caches.delete(n);
              }),
          );
        })
        .then(function () {
          return self.clients.claim();
        }),
    );
  });

  self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (req.method !== "GET") return; // Server Actions y demás POST: siempre a la red
    var url = new URL(req.url);

    if (req.mode === "navigate" && url.origin === self.location.origin) {
      if (url.pathname.indexOf("/auth/signout") === 0) {
        // Al cerrar sesión se borran las páginas guardadas del propietario.
        event.waitUntil(caches.delete(CACHE_PAGES));
        return;
      }
      if (url.pathname.indexOf("/auth/") === 0) return;
      event.respondWith(handleNavigation(event, req, url));
      return;
    }

    if (url.origin === self.location.origin && url.pathname.indexOf("/_next/static/") === 0) {
      event.respondWith(cacheFirst(CACHE_STATIC, req, req, 0, false));
      return;
    }

    var key = normalizeCacheKey(req.url, self.location.origin);
    if (key && (req.destination === "image" || url.pathname === "/_next/image")) {
      event.respondWith(cacheFirst(CACHE_THUMBS, req, new Request(key), MAX_THUMBS, true));
    }
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { normalizeCacheKey: normalizeCacheKey, isCacheablePage: isCacheablePage };
}
