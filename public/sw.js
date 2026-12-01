/* Service worker de Esentzia (manual, sin dependencias). Ver README, sección PWA.
 * - Navegaciones HTML: red primero; si falla, la última versión cacheada; si no, /offline.
 * - /_next/static/*: caché primero (los nombres llevan hash).
 * - Miniaturas (/_next/image y Supabase Storage): caché primero con clave SIN ?token=.
 * Nunca se cachean POST (Server Actions), /auth/*, ni respuestas que no sean 200.
 * - Datos privados (esentzia-pages-* y esentzia-thumbs-*): los borra el CLIENTE antes de cerrar
 *   sesión (el botón usa una Server Action POST que el SW no ve) y al montar /login
 *   (lib/auth/clear-caches.ts). El SW, además, los borra ante una navegación a /auth/signout.
 * - Sube VERSION al cambiar la lógica de caché: en `activate` se borran las cachés esentzia-*
 *   de otras versiones.
 * - Web Push (recordatorio semanal): `push` muestra la notificación y `notificationclick` abre o
 *   enfoca la app en la URL del mensaje (solo rutas del propio origen). No toca las cachés. */
"use strict";

var VERSION = "v4";
var CACHE_SHELL = "esentzia-shell-" + VERSION;
var CACHE_PAGES = "esentzia-pages-" + VERSION;
var CACHE_STATIC = "esentzia-static-" + VERSION;
var CACHE_THUMBS = "esentzia-thumbs-" + VERSION;
var CURRENT = [CACHE_SHELL, CACHE_PAGES, CACHE_STATIC, CACHE_THUMBS];
var SHELL_URLS = ["/offline", "/icons/icon-192.png", "/icons/apple-touch-icon.png"];
var MAX_PAGES = 60;
var MAX_THUMBS = 200;
/** Ficheros de /_next/static (JS, CSS, fuentes): con hash, se acumulan en cada despliegue. */
var MAX_STATIC = 150;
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

/**
 * `Cache-Control: no-store` explícito (p. ej. el de /compartido). Next envía en sus páginas
 * dinámicas `private, no-cache, no-store, ...`: esas siguen siendo cacheables (privadas, las
 * borra el cliente al cerrar sesión) para que funcione el modo sin conexión.
 */
function isExplicitNoStore(response) {
  var cc = (response.headers && response.headers.get("Cache-Control")) || "";
  return /no-store/i.test(cc) && !/no-cache/i.test(cc);
}

function isCacheablePage(url, response) {
  return (
    response.status === 200 &&
    !response.redirected &&
    url.pathname !== "/login" &&
    url.pathname.indexOf("/compartido/") !== 0 &&
    !isExplicitNoStore(response) &&
    url.pathname.indexOf("/auth/") !== 0 &&
    url.pathname !== "/offline"
  );
}

/**
 * Guarda borrando antes la entrada: `put` sobre una clave existente no la mueve al final de
 * `keys()`, así que sin el `delete` `trim` expulsaría primero lo recién usado. Con él, el orden
 * es el de la última escritura (LRU aproximado: una lectura de caché no reordena).
 */
function putFresh(cache, key, response) {
  return cache.delete(key).then(function () {
    return cache.put(key, response);
  });
}

/** Deja como mucho `max` entradas, borrando las más antiguas (primeras de `keys()`). */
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

/**
 * Una miniatura solo es válida si el servidor dijo que es una imagen. Sin esta comprobación, un
 * 200 con HTML (página de login, desafío de un cortafuegos...) quedaría guardado 30 días bajo
 * la clave sin token y la imagen no volvería a verse en ese dispositivo.
 */
function isImageResponse(response) {
  var type = (response.headers && response.headers.get("Content-Type")) || "";
  return response.status === 200 && /^image\//i.test(type);
}

function isFresh(response) {
  var at = Number(response.headers.get(STAMP));
  return !at || Date.now() - at < THUMB_MAX_AGE_MS;
}

var PUSH_DEFAULT = { title: "Esentzia", body: "", url: "/", tag: "esentzia" };

/**
 * Ruta interna segura ("/algo"); si no, "/". Rechaza "//host", barras invertidas, espacios y
 * controles (el parser de URL quita los tabuladores: "/<TAB>/host" acabaría en otro origen).
 */
function safePath(raw) {
  return typeof raw === "string" && raw.length <= 300 && /^\/(?!\/)[^\s\\]*$/.test(raw) ? raw : "/";
}

/** Texto acotado; si no es texto, el valor por defecto. */
function shortText(raw, max, fallback) {
  return typeof raw === "string" && raw.trim() !== "" ? raw.slice(0, max) : fallback;
}

/** Datos del mensaje push (JSON enviado por el servidor) normalizados y acotados. */
function parsePushPayload(text) {
  var data = {};
  try {
    data = JSON.parse(text || "{}") || {};
  } catch {
    data = {};
  }
  return {
    title: shortText(data.title, 80, PUSH_DEFAULT.title),
    body: shortText(data.body, 200, PUSH_DEFAULT.body),
    url: safePath(data.url),
    tag: shortText(data.tag, 64, PUSH_DEFAULT.tag),
  };
}

var FALLBACK_HTML =
  "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>" +
  "<style>body{background:#faf7f2;color:#1c1916;font-family:sans-serif;padding:2rem}@media(prefers-color-scheme:dark){body{background:#0f0d0b;color:#f3eee4}}</style>" +
  "<body>" +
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
                return putFresh(c, url.pathname + url.search, copy).then(function () {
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
        if (hit && (!expires || (isFresh(hit) && isImageResponse(hit)))) return hit;
        return fetch(req).then(
          function (res) {
            if (res.status !== 200) return res; // nunca cachear errores ni opacas
            if (expires && !isImageResponse(res)) return res; // miniatura que no es imagen
            var store = expires ? stamped(res.clone()) : Promise.resolve(res.clone());
            store
              .then(function (r) {
                return putFresh(cache, keyReq, r);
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

  self.addEventListener("push", function (event) {
    var p = parsePushPayload(event.data ? event.data.text() : "");
    event.waitUntil(
      self.registration.showNotification(p.title, {
        body: p.body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: p.tag,
        lang: "es",
        data: { url: p.url },
      }),
    );
  });

  self.addEventListener("notificationclick", function (event) {
    event.notification.close();
    var data = event.notification.data || {};
    var resolved = new URL(safePath(data.url), self.location.origin);
    var target =
      resolved.origin === self.location.origin ? resolved.href : self.location.origin + "/";
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          if (new URL(c.url).origin !== self.location.origin) continue;
          // Una ventana de la app ya abierta: se enfoca y se lleva a la URL.
          return c.focus().then(function (w) {
            return w && "navigate" in w ? w.navigate(target) : w;
          });
        }
        return self.clients.openWindow(target);
      }),
    );
  });

  self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (req.method !== "GET") return; // Server Actions y demás POST: siempre a la red
    var url = new URL(req.url);

    if (req.mode === "navigate" && url.origin === self.location.origin) {
      if (url.pathname.indexOf("/auth/signout") === 0) {
        // Navegación GET a /auth/signout (p. ej. correo fuera de la allowlist): se borran las
        // páginas y miniaturas privadas. El botón de cerrar sesión es un POST (Server Action)
        // que no pasa por aquí: ese caso lo limpia el cliente (lib/auth/clear-caches.ts).
        event.waitUntil(Promise.all([caches.delete(CACHE_PAGES), caches.delete(CACHE_THUMBS)]));
        return;
      }
      if (url.pathname.indexOf("/auth/") === 0) return;
      event.respondWith(handleNavigation(event, req, url));
      return;
    }

    if (url.origin === self.location.origin && url.pathname.indexOf("/_next/static/") === 0) {
      event.respondWith(cacheFirst(CACHE_STATIC, req, req, MAX_STATIC, false));
      return;
    }

    var key = normalizeCacheKey(req.url, self.location.origin);
    if (key && (req.destination === "image" || url.pathname === "/_next/image")) {
      event.respondWith(cacheFirst(CACHE_THUMBS, req, new Request(key), MAX_THUMBS, true));
    }
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    normalizeCacheKey: normalizeCacheKey,
    isCacheablePage: isCacheablePage,
    isImageResponse: isImageResponse,
    putFresh: putFresh,
    trim: trim,
    parsePushPayload: parsePushPayload,
    safePath: safePath,
  };
}
