import { describe, expect, it } from "vitest";
import { base64UrlToUint8Array, soportePush, type EntornoNavegador } from "@/lib/push/client";
import {
  isAllowedPushEndpoint,
  isPushHost,
  PUSH_ENDPOINT_REGEX,
  PUSH_HOSTS,
  pushEndpointSchema,
  pushSubscriptionSchema,
} from "@/lib/push/schema";

const valida = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123:APA91b",
  expirationTime: null,
  keys: { p256dh: "B".repeat(87), auth: "a_b-".repeat(5) + "zz" },
};

describe("pushSubscriptionSchema", () => {
  it("acepta la forma de PushSubscription.toJSON() y descarta campos extra", () => {
    const r = pushSubscriptionSchema.safeParse({ ...valida, extra: "x" });
    expect(r.success).toBe(true);
    expect(r.success && "extra" in r.data).toBe(false);
  });

  it.each([
    "https://updates.push.services.mozilla.com/wpush/v2/gAAA",
    "https://web.push.apple.com/QGuQ",
    "https://wns2-par02p.notify.windows.com/w/?token=BQYAAA",
  ])("acepta servicios de push conocidos: %s", (endpoint) => {
    expect(pushSubscriptionSchema.safeParse({ ...valida, endpoint }).success).toBe(true);
  });

  it.each([
    ["http", "http://fcm.googleapis.com/fcm/send/x"],
    ["host interno", "https://localhost/push"],
    ["IP", "https://169.254.169.254/latest"],
    ["dominio parecido", "https://fcm.googleapis.com.evil.com/x"],
    ["sufijo sin punto", "https://evilfcm.googleapis.com/x"],
    ["credenciales", "https://user:pw@fcm.googleapis.com/x"],
    ["puerto", "https://fcm.googleapis.com:8443/x"],
    ["no URL", "fcm.googleapis.com/x"],
    ["demasiado largo", "https://fcm.googleapis.com/" + "a".repeat(2100)],
  ])("rechaza endpoint (%s)", (_, endpoint) => {
    expect(pushSubscriptionSchema.safeParse({ ...valida, endpoint }).success).toBe(false);
  });

  it.each([
    ["p256dh corta", { p256dh: "B".repeat(20), auth: valida.keys.auth }],
    ["p256dh larga", { p256dh: "B".repeat(200), auth: valida.keys.auth }],
    ["p256dh base64 estándar", { p256dh: "B+/".repeat(29), auth: valida.keys.auth }],
    ["auth corta", { p256dh: valida.keys.p256dh, auth: "abc" }],
    ["auth larga", { p256dh: valida.keys.p256dh, auth: "a".repeat(40) }],
    ["auth con espacios", { p256dh: valida.keys.p256dh, auth: "aaaa aaaa aaaa aaaa" }],
  ])("rechaza claves no válidas (%s)", (_, keys) => {
    expect(pushSubscriptionSchema.safeParse({ ...valida, keys }).success).toBe(false);
  });

  it("rechaza si faltan claves", () => {
    expect(pushSubscriptionSchema.safeParse({ endpoint: valida.endpoint }).success).toBe(false);
    expect(pushSubscriptionSchema.safeParse(null).success).toBe(false);
  });

  it("el esquema de endpoint suelto aplica la misma validación", () => {
    expect(pushEndpointSchema.safeParse(valida.endpoint).success).toBe(true);
    expect(pushEndpointSchema.safeParse("https://example.com/x").success).toBe(false);
  });

  it("isPushHost no distingue mayúsculas", () => {
    expect(isPushHost("FCM.GoogleApis.com")).toBe(true);
  });
});

describe("isAllowedPushEndpoint (misma regla que el CHECK de la BD)", () => {
  it.each(PUSH_HOSTS.map((h) => `https://${h}/x`))("acepta %s", (u) => {
    expect(isAllowedPushEndpoint(u)).toBe(true);
    expect(PUSH_ENDPOINT_REGEX.test(u)).toBe(true);
  });

  it.each([
    "https://fcm.googleapis.com\\@evil.com/x",
    "https://fcm.googleapis.com/a b",
    "https://fcm.googleapis.com/a\nb",
    "https://fcm.googleapis.com/a\\b",
    "https://fcm.googleapis.com:443/x",
    "https://u@fcm.googleapis.com/x",
    "https://fcm.googleapis.com@evil.com/x",
    "https://fcmXgoogleapis.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
  ])("rechaza %s", (u) => {
    expect(isAllowedPushEndpoint(u)).toBe(false);
  });

  it("rechaza lo que no es texto", () => {
    expect(isAllowedPushEndpoint(null)).toBe(false);
    expect(isAllowedPushEndpoint(42)).toBe(false);
  });
});

describe("cliente push", () => {
  it("base64UrlToUint8Array decodifica base64url sin relleno", () => {
    expect(Array.from(base64UrlToUint8Array("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });

  const base: EntornoNavegador = {
    userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/140",
    maxTouchPoints: 5,
    standalone: false,
    tieneServiceWorker: true,
    tienePushManager: true,
    tieneNotification: true,
  };

  it("detecta soporte, iOS sin instalar y navegadores sin Push", () => {
    expect(soportePush(base)).toBe("soportado");
    const iphone = { ...base, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)" };
    expect(soportePush({ ...iphone, tienePushManager: false })).toBe("ios_sin_instalar");
    expect(soportePush({ ...iphone, standalone: true })).toBe("soportado");
    const ipad = { ...base, userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
    expect(soportePush(ipad)).toBe("ios_sin_instalar");
    expect(soportePush({ ...ipad, maxTouchPoints: 0 })).toBe("soportado");
    expect(soportePush({ ...base, tienePushManager: false })).toBe("no_soportado");
  });
});
