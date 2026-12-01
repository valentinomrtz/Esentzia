import { beforeEach, describe, expect, it, vi } from "vitest";
import { item, uso, uuid } from "../ai/fixtures";

vi.mock("server-only", () => ({}));

// web-push mockeado: ni red ni claves reales. WebPushError conserva la forma real (statusCode).
const sendNotification = vi.fn();
class WebPushError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}
vi.mock("web-push", () => ({ sendNotification, WebPushError }));

const { sendPush } = await import("@/lib/push/send");
const { elegirPerfumeSemana, payloadSemana, situacionSemana } = await import("@/lib/push/semana");
const { runRecordatorio, MAX_FALLOS, MARGEN_REENVIO_MS } = await import("@/lib/push/recordatorio");
type Repo = import("@/lib/push/recordatorio").RecordatorioRepo;
type Row = import("@/lib/push/recordatorio").SubscriptionRow;

const VAPID = { vapidPublicKey: "pub", vapidPrivateKey: "priv", vapidSubject: "https://x.test" };
// Lunes 2026-12-07, 07:00 UTC (08:00 en Madrid): invierno.
const NOW = new Date("2026-12-07T07:00:00Z");

const sub = (over: Partial<Row> = {}): Row => ({
  id: uuid(100),
  user_id: uuid(1),
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  p256dh: "B".repeat(87),
  auth: "a".repeat(22),
  last_sent_at: null,
  failed_count: 0,
  ...over,
});

function fakeRepo(subs: Row[], data = { items: [item(), item()], usos: [] }): Repo {
  return {
    listSubscriptions: vi.fn(async () => subs),
    loadUserData: vi.fn(async () => data),
    deleteSubscription: vi.fn(async () => {}),
    markSent: vi.fn(async () => {}),
    markFailed: vi.fn(async () => {}),
  };
}

const realSend: Parameters<typeof runRecordatorio>[0]["send"] = (s, p) => sendPush(s, p, VAPID);

// Con llaves: si beforeEach devuelve una función, Vitest la ejecuta como limpieza.
beforeEach(() => {
  sendNotification.mockReset();
});

/** Rechazo perezoso (crearlo con antelación lo marca como no gestionado). */
const rechaza = (e: Error) =>
  sendNotification.mockImplementation(async () => {
    throw e;
  });

describe("situación y elección del perfume", () => {
  it("situación genérica según la estación (Europe/Madrid)", () => {
    expect(situacionSemana(NOW)).toBe("Día a día esta semana, invierno");
    expect(situacionSemana(new Date("2026-07-06T07:00:00Z"))).toBe("Día a día esta semana, verano");
    expect(situacionSemana(new Date("2026-10-05T07:00:00Z"))).toBe("Día a día esta semana, otoño");
  });

  it("elige el perfume de invierno frente al de verano y arma el mensaje", () => {
    const invierno = item({
      marca: "Casa",
      nombre: "Nieve",
      etiquetas_estacion: ["invierno"],
      etiquetas_momento: ["dia"],
      etiquetas_ocasion: ["diario"],
      valoracion_personal: 5,
    });
    const verano = item({
      marca: "Casa",
      nombre: "Playa",
      etiquetas_estacion: ["verano"],
      etiquetas_momento: ["dia"],
      etiquetas_ocasion: ["diario"],
      fragrance: { familia_olfativa: "citricos", acordes: ["cítrico"] } as never,
    });
    const p = elegirPerfumeSemana([verano, invierno], [], NOW);
    expect(p).toEqual({ collectionItemId: invierno.id, marca: "Casa", nombre: "Nieve" });
    expect(payloadSemana(p!)).toEqual({
      title: "Tu perfume de la semana",
      body: "Tu perfume de la semana: Casa Nieve",
      url: `/coleccion/${invierno.id}`,
      tag: "esentzia-semana",
    });
  });

  it("ignora archivados y frascos vacíos; null si no queda ninguno", () => {
    const vacio = item({ nivel_restante: 0 });
    const archivado = item({ activo: false });
    expect(elegirPerfumeSemana([vacio, archivado], [], NOW)).toBeNull();
    expect(elegirPerfumeSemana([], [], NOW)).toBeNull();
    const unico = item();
    expect(
      elegirPerfumeSemana([vacio, unico], [uso(unico.id, "2026-12-01")], NOW)?.collectionItemId,
    ).toBe(unico.id);
  });
});

describe("sendPush (web-push mockeado)", () => {
  const payload = { title: "t", body: "b", url: "/", tag: "x" };

  it("envía con la suscripción, el payload JSON y las claves VAPID por llamada", async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    expect(await sendPush(sub(), payload, VAPID)).toBe("ok");
    const [s, body, opts] = sendNotification.mock.calls[0]!;
    expect(s).toEqual({
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) },
    });
    expect(JSON.parse(body)).toEqual(payload);
    expect(opts).toMatchObject({
      vapidDetails: { subject: "https://x.test", publicKey: "pub", privateKey: "priv" },
      TTL: 86400,
    });
  });

  it.each([404, 410])("%i → gone", async (status) => {
    rechaza(new WebPushError("gone", status));
    expect(await sendPush(sub(), payload, VAPID)).toBe("gone");
  });

  it("otros errores → error", async () => {
    rechaza(new WebPushError("boom", 500));
    expect(await sendPush(sub(), payload, VAPID)).toBe("error");
    rechaza(new Error("socket"));
    expect(await sendPush(sub(), payload, VAPID)).toBe("error");
  });
});

describe("runRecordatorio", () => {
  it("envía y marca como enviada", async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    const repo = fakeRepo([sub()]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ suscripciones: 1, enviadas: 1, borradas: 0, fallidas: 0 });
    expect(repo.markSent).toHaveBeenCalledWith(uuid(100), NOW);
    expect(JSON.parse(sendNotification.mock.calls[0]![1]).body).toMatch(
      /^Tu perfume de la semana: /,
    );
  });

  it("410: borra la suscripción", async () => {
    rechaza(new WebPushError("Gone", 410));
    const repo = fakeRepo([sub()]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ enviadas: 0, borradas: 1 });
    expect(repo.deleteSubscription).toHaveBeenCalledWith(uuid(100));
    expect(repo.markFailed).not.toHaveBeenCalled();
  });

  it("otro error: aumenta failed_count; al llegar al máximo, la borra", async () => {
    rechaza(new WebPushError("err", 503));
    const repo = fakeRepo([
      sub({ id: uuid(101), failed_count: 1 }),
      sub({ id: uuid(102), failed_count: MAX_FALLOS - 1 }),
    ]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ fallidas: 1, borradas: 1 });
    expect(repo.markFailed).toHaveBeenCalledWith(uuid(101), 2);
    expect(repo.deleteSubscription).toHaveBeenCalledWith(uuid(102));
  });

  it("no reenvía si se envió hace poco (ejecución duplicada del cron)", async () => {
    const reciente = new Date(NOW.getTime() - MARGEN_REENVIO_MS + 60_000).toISOString();
    const repo = fakeRepo([sub({ last_sent_at: reciente })]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ omitidas: 1, enviadas: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
    expect(repo.loadUserData).not.toHaveBeenCalled();
  });

  it("sin perfumes (o error al leer la colección) no envía nada", async () => {
    const vacia = fakeRepo([sub()], { items: [], usos: [] });
    expect(await runRecordatorio({ repo: vacia, send: realSend, now: NOW })).toMatchObject({
      sinPerfume: 1,
      enviadas: 0,
    });
    const rota = fakeRepo([sub()]);
    rota.loadUserData = vi.fn(async () => null);
    expect(await runRecordatorio({ repo: rota, send: realSend, now: NOW })).toMatchObject({
      sinPerfume: 1,
    });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("carga la colección una vez por usuario aunque tenga varios dispositivos", async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    const repo = fakeRepo([
      sub({ id: uuid(101) }),
      sub({ id: uuid(102), endpoint: "https://fcm.googleapis.com/fcm/send/def" }),
    ]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r.enviadas).toBe(2);
    expect(repo.loadUserData).toHaveBeenCalledTimes(1);
  });
});
