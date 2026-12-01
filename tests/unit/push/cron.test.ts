import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isCronAuthorized } from "@/lib/push/cron-auth";

vi.mock("server-only", () => ({}));

const SECRET = "s3cr3t-de-prueba-0123456789";

describe("isCronAuthorized", () => {
  it("sin cabecera → no", () => {
    expect(isCronAuthorized(null, SECRET)).toBe(false);
    expect(isCronAuthorized(undefined, SECRET)).toBe(false);
  });

  it("cabecera mala → no", () => {
    expect(isCronAuthorized("Bearer otro-secreto-cualquiera", SECRET)).toBe(false);
    expect(isCronAuthorized(SECRET, SECRET)).toBe(false);
    expect(isCronAuthorized(`bearer ${SECRET}`, SECRET)).toBe(false);
    expect(isCronAuthorized(`Bearer ${SECRET} `, SECRET)).toBe(false);
    expect(isCronAuthorized("", SECRET)).toBe(false);
  });

  it("sin secreto configurado → nunca", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer null", null)).toBe(false);
  });

  it("cabecera buena → sí", () => {
    expect(isCronAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });
});

// --- Route handler: la autorización corta antes de tocar BD o red ------------------------------

const runRecordatorio = vi.fn();
vi.mock("@/lib/push/recordatorio", () => ({ runRecordatorio }));
vi.mock("@/lib/push/repo", () => ({ createRecordatorioRepo: vi.fn(() => ({})) }));
vi.mock("@/lib/push/send", () => ({ sendPush: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/env.server", () => ({
  getCronSecret: () => process.env.CRON_SECRET ?? null,
  getPushEnv: () => ({ vapidPublicKey: "p", vapidPrivateKey: "k", vapidSubject: "https://x" }),
}));

const { GET } = await import("@/app/api/cron/recordatorio/route");

const req = (auth?: string) =>
  new Request("https://esentzia.test/api/cron/recordatorio", {
    headers: auth ? { authorization: auth } : {},
  });

describe("GET /api/cron/recordatorio", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", SECRET);
    runRecordatorio.mockReset();
    runRecordatorio.mockResolvedValue({
      suscripciones: 1,
      enviadas: 1,
      omitidas: 0,
      borradas: 0,
      fallidas: 0,
      sinPerfume: 0,
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sin cabecera: 401 y no procesa nada", async () => {
    const res = await GET(req());
    expect(res.status).toBe(401);
    expect(runRecordatorio).not.toHaveBeenCalled();
  });

  it("cabecera mala: 401", async () => {
    const res = await GET(req("Bearer incorrecto"));
    expect(res.status).toBe(401);
    expect(runRecordatorio).not.toHaveBeenCalled();
  });

  it("cabecera buena: 200 con el resumen", async () => {
    const res = await GET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, enviadas: 1 });
    expect(runRecordatorio).toHaveBeenCalledOnce();
  });

  it("sin CRON_SECRET en el servidor: 401 incluso con 'Bearer '", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await GET(req("Bearer "));
    expect(res.status).toBe(401);
  });
});
