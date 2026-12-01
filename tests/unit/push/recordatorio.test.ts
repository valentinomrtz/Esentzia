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
const { createRecordatorioRepo } = await import("@/lib/push/repo");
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
    isUserAllowed: vi.fn(async () => true),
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

  it.each([
    "https://169.254.169.254/latest/meta-data",
    "https://localhost:8443/x",
    "https://fcm.googleapis.com.evil.com/x",
    "http://fcm.googleapis.com/fcm/send/abc",
  ])("endpoint fuera de la lista (%s): no hace la petición y devuelve gone", async (endpoint) => {
    expect(await sendPush(sub({ endpoint }), payload, VAPID)).toBe("gone");
    expect(sendNotification).not.toHaveBeenCalled();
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

  it("usuario fuera de ALLOWED_EMAILS: borra sus suscripciones y no envía nada", async () => {
    const repo = fakeRepo([sub({ id: uuid(101) }), sub({ id: uuid(102) })]);
    repo.isUserAllowed = vi.fn(async () => false);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ enviadas: 0, borradas: 2 });
    expect(repo.deleteSubscription).toHaveBeenCalledWith(uuid(101));
    expect(repo.deleteSubscription).toHaveBeenCalledWith(uuid(102));
    expect(repo.loadUserData).not.toHaveBeenCalled();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("si no se puede comprobar la allowlist, no envía ni borra", async () => {
    const repo = fakeRepo([sub()]);
    repo.isUserAllowed = vi.fn(async () => null);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ enviadas: 0, borradas: 0, fallidas: 1 });
    expect(repo.deleteSubscription).not.toHaveBeenCalled();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("endpoint manipulado en la BD: no se envía y se borra la fila", async () => {
    const repo = fakeRepo([sub({ endpoint: "https://10.0.0.1/x" })]);
    const r = await runRecordatorio({ repo, send: realSend, now: NOW });
    expect(r).toMatchObject({ enviadas: 0, borradas: 1 });
    expect(repo.deleteSubscription).toHaveBeenCalledWith(uuid(100));
    expect(sendNotification).not.toHaveBeenCalled();
  });
});

describe("createRecordatorioRepo.isUserAllowed", () => {
  function fakeAdmin(users: Record<string, string | { status: number }>) {
    const getUserById = vi.fn(async (id: string) => {
      const u = users[id];
      if (u === undefined) return { data: { user: null }, error: { status: 404 } };
      if (typeof u !== "string") return { data: { user: null }, error: u };
      return { data: { user: { id, email: u } }, error: null };
    });
    return { admin: { auth: { admin: { getUserById } } } as never, getUserById };
  }

  it("comprueba el correo con la allowlist y cachea por usuario", async () => {
    const { admin, getUserById } = fakeAdmin({
      [uuid(1)]: "Dueño@Example.com",
      [uuid(2)]: "otro@example.com",
    });
    const repo = createRecordatorioRepo(admin, () => ["dueño@example.com"]);
    expect(await repo.isUserAllowed(uuid(1))).toBe(true);
    expect(await repo.isUserAllowed(uuid(1))).toBe(true);
    expect(await repo.isUserAllowed(uuid(2))).toBe(false);
    expect(await repo.isUserAllowed(uuid(3))).toBe(false); // ya no existe
    expect(getUserById).toHaveBeenCalledTimes(3);
  });

  it("error transitorio de Auth: null (no se decide ni se cachea)", async () => {
    const { admin, getUserById } = fakeAdmin({ [uuid(1)]: { status: 500 } });
    const repo = createRecordatorioRepo(admin, () => ["a@example.com"]);
    expect(await repo.isUserAllowed(uuid(1))).toBeNull();
    expect(await repo.isUserAllowed(uuid(1))).toBeNull();
    expect(getUserById).toHaveBeenCalledTimes(2);
  });
});
