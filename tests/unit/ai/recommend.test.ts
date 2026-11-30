import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import type { ClaudeCaller, ClaudeReply } from "@/lib/ai/client";
import type { RecommendDeps } from "@/lib/ai/recommend";
import { item, uuid } from "./fixtures";

vi.mock("server-only", () => ({}));

const { recommendWith, validarRespuesta, MAX_INTENTOS } = await import("@/lib/ai/recommend");
const { mapClaudeError } = await import("@/lib/ai/errors");
const { RESPUESTA_JSON_SCHEMA } = await import("@/lib/ai/client");

const A = item({ marca: "Terre", nombre: "Hermès", nivel_restante: 12 });
const B = item({ marca: "Dior", nombre: "Homme" });
const INVENTADO = uuid(777777);

const rec = (id: string, puntuacion = 80) => ({
  collection_item_id: id,
  puntuacion_encaje: puntuacion,
  justificacion_notas: "Notas cítricas y amaderadas que funcionan con el fresco.",
  justificacion_personal: "Le diste un 5 la última vez.",
  advertencia: null,
});

const respuesta = (over: Record<string, unknown> = {}) => ({
  recomendaciones: [rec(A.id, 90), rec(B.id, 70)],
  eleccion_final: { collection_item_id: A.id, frase: "Es tu apuesta segura para esta cena." },
  sin_encaje_bueno: false,
  comentario_general: "Aplica con moderación.",
  ...over,
});

const reply = (body: unknown, extra: Partial<ClaudeReply> = {}): ClaudeReply => ({
  text: typeof body === "string" ? body : JSON.stringify(body),
  stopReason: "end_turn",
  model: "claude-opus-5-5",
  ...extra,
});

function setup(
  caller: ClaudeCaller,
  over: Partial<RecommendDeps> = {},
): { deps: RecommendDeps; calls: ReturnType<typeof vi.fn>; saved: unknown[] } {
  const calls = vi.fn(caller);
  const saved: unknown[] = [];
  const deps: RecommendDeps = {
    apiKey: "sk-test",
    model: "claude-opus-5-5",
    createCaller: () => calls,
    loadData: async () => ({ ok: true, data: { items: [A, B], usos: [] } }),
    saveHistory: async (input) => {
      saved.push(input);
      return { ok: true, data: { id: uuid(4242) } };
    },
    now: () => new Date("2026-11-29T20:00:00Z"),
    ...over,
  };
  return { deps, calls, saved };
}

describe("validarRespuesta", () => {
  const ids = new Set([A.id, B.id]);

  it("acepta una respuesta válida y ordena por encaje", () => {
    const v = validarRespuesta(
      JSON.stringify(respuesta({ recomendaciones: [rec(B.id, 60), rec(A.id, 95)] })),
      ids,
    );
    expect(v.ok && v.data.recomendaciones.map((r) => r.collection_item_id)).toEqual([A.id, B.id]);
  });

  it("descarta ids inventados y duplicados", () => {
    const v = validarRespuesta(
      JSON.stringify(
        respuesta({ recomendaciones: [rec(A.id), rec(INVENTADO), rec(B.id), rec(A.id)] }),
      ),
      ids,
    );
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.data.recomendaciones).toHaveLength(2);
      expect(v.descartados).toBe(2);
    }
  });

  it("exige >= 2 recomendaciones válidas y elección final entre ellas", () => {
    expect(
      validarRespuesta(JSON.stringify(respuesta({ recomendaciones: [rec(A.id)] })), ids).ok,
    ).toBe(false);
    const fuera = { collection_item_id: B.id, frase: "Otra opción." };
    expect(
      validarRespuesta(
        JSON.stringify(respuesta({ recomendaciones: [rec(A.id)], eleccion_final: fuera })),
        ids,
      ).ok,
    ).toBe(false);
  });

  it("inválida si todas las recomendaciones son inventadas o la elección es inventada", () => {
    expect(
      validarRespuesta(JSON.stringify(respuesta({ recomendaciones: [rec(INVENTADO)] })), ids).ok,
    ).toBe(false);
    expect(
      validarRespuesta(
        JSON.stringify(
          respuesta({ eleccion_final: { collection_item_id: INVENTADO, frase: "Esta." } }),
        ),
        ids,
      ).ok,
    ).toBe(false);
  });

  it("acepta 0 recomendaciones con sin_encaje_bueno y rechaza sin él", () => {
    const honesta = { recomendaciones: [], eleccion_final: null, sin_encaje_bueno: true };
    expect(validarRespuesta(JSON.stringify(respuesta(honesta)), ids).ok).toBe(true);
    expect(
      validarRespuesta(JSON.stringify(respuesta({ ...honesta, sin_encaje_bueno: false })), ids).ok,
    ).toBe(false);
  });

  it("rechaza JSON roto, más de 4 recomendaciones, puntuación fuera de rango y textos largos", () => {
    expect(validarRespuesta("{no json", ids).ok).toBe(false);
    expect(
      validarRespuesta(
        JSON.stringify(respuesta({ recomendaciones: Array(5).fill(rec(A.id)) })),
        ids,
      ).ok,
    ).toBe(false);
    expect(
      validarRespuesta(JSON.stringify(respuesta({ recomendaciones: [rec(A.id, 101)] })), ids).ok,
    ).toBe(false);
    expect(
      validarRespuesta(JSON.stringify(respuesta({ comentario_general: "x".repeat(1001) })), ids).ok,
    ).toBe(false);
  });
});

describe("recommendWith", () => {
  it("valida la entrada (3-600 caracteres, recortada) sin llamar a nada", async () => {
    const { deps, calls } = setup(async () => reply(respuesta()));
    expect(await recommendWith(deps, { situacion: "  a " })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await recommendWith(deps, { situacion: "x".repeat(601) })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(calls).not.toHaveBeenCalled();
  });

  it("sin clave → recomienda por reglas (sin llamar a Claude) y lo guarda como reglas", async () => {
    const { deps, calls, saved } = setup(async () => reply(respuesta()), { apiKey: undefined });
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(calls).not.toHaveBeenCalled();
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(r.ok && r.data.respuesta.comentario_general).toMatch(/sin IA/);
    expect(saved[0]).toMatchObject({ modelo: "reglas", version_prompt: "reglas.v1" });
  });

  it("colección vacía → respuesta honesta sin llamar a la API (y se guarda)", async () => {
    const { deps, calls, saved } = setup(async () => reply(respuesta()), {
      loadData: async () => ({ ok: true, data: { items: [], usos: [] } }),
    });
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(calls).not.toHaveBeenCalled();
    expect(r.ok && r.data.respuesta.sin_encaje_bueno).toBe(true);
    expect(r.ok && r.data.respuesta.recomendaciones).toEqual([]);
    expect(saved).toHaveLength(1);
  });

  it("éxito: devuelve respuesta, items mínimos e historyId; guarda modelo y versión", async () => {
    const { deps, calls, saved } = setup(async () => reply(respuesta()));
    const r = await recommendWith(deps, { situacion: "  cena formal en otoño  " });
    expect(calls).toHaveBeenCalledTimes(1);
    const req = calls.mock.calls[0]![0];
    expect(req.model).toBe("claude-opus-5-5");
    expect(req.user).toContain("<situacion_usuario>\ncena formal en otoño\n</situacion_usuario>");
    expect(req.system).not.toContain("cena formal");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.historyId).toBe(uuid(4242));
    expect(r.data.items).toEqual([
      expect.objectContaining({ id: A.id, marca: "Terre", nombre: "Hermès", nivel_restante: 12 }),
      expect.objectContaining({ id: B.id, imagen_thumb_path: null }),
    ]);
    expect(saved[0]).toMatchObject({
      prompt: "cena formal en otoño",
      modelo: "claude-opus-5-5",
      version_prompt: "recomendador-v1",
      respuesta_json: { estado: "ok" },
    });
  });

  it("reintenta UNA vez si la respuesta no valida y luego acepta", async () => {
    const respuestas = [reply("{roto"), reply(respuesta())];
    const { deps, calls } = setup(async () => respuestas.shift()!);
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok).toBe(true);
    expect(calls).toHaveBeenCalledTimes(2);
    expect(calls.mock.calls[1]![0].user).toMatch(/intento anterior no era válido/);
  });

  it("dos respuestas inválidas → cae a reglas", async () => {
    const { deps, calls, saved } = setup(async () =>
      reply(respuesta({ recomendaciones: [rec(INVENTADO)], eleccion_final: null })),
    );
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(calls).toHaveBeenCalledTimes(MAX_INTENTOS);
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(r.ok && r.data.respuesta.comentario_general).toMatch(/reglas internas/);
    expect(saved[0]).toMatchObject({ modelo: "reglas", respuesta_json: { estado: "ok" } });
  });

  it("max_tokens no se reintenta y cae a reglas", async () => {
    const { deps, calls } = setup(async () => reply("{", { stopReason: "max_tokens" }));
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(r.ok && r.data.respuesta.comentario_general).toMatch(/reglas internas/);
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("el reintento por validación usa maxRetries 0", async () => {
    const respuestas = [reply("{"), reply(respuesta())];
    const { deps, calls } = setup(async () => respuestas.shift()!);
    expect((await recommendWith(deps, { situacion: "cena formal" })).ok).toBe(true);
    expect(calls.mock.calls[0]![0].maxRetries).toBeUndefined();
    expect(calls.mock.calls[1]![0].maxRetries).toBe(0);
  });

  it("refusal no se reintenta y cae a reglas", async () => {
    const { deps, calls } = setup(async () => reply("", { stopReason: "refusal" }));
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(r.ok && r.data.respuesta.comentario_general).toMatch(/reglas internas/);
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("error de la API (límite/sobrecarga/timeout) → cae a reglas e indica el motivo", async () => {
    const { deps, calls, saved } = setup(async () => {
      throw new Anthropic.RateLimitError(429, undefined, "rate", new Headers());
    });
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(calls).toHaveBeenCalledTimes(1);
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(r.ok && r.data.respuesta.comentario_general).toMatch(/reglas internas/);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ modelo: "reglas", respuesta_json: { estado: "ok" } });
  });

  it("éxito con Claude marca motor claude", async () => {
    const { deps } = setup(async () => reply(respuesta()));
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.motor).toBe("claude");
  });

  it("error de BD al cargar → db_error; sin sesión → unauthorized", async () => {
    const a = setup(async () => reply(respuesta()), {
      loadData: async () => ({ ok: false, code: "db_error", message: "x" }),
    });
    expect(await recommendWith(a.deps, { situacion: "cena" })).toMatchObject({ code: "db_error" });
    const b = setup(async () => reply(respuesta()), {
      loadData: async () => ({ ok: false, code: "unauthorized", message: "x" }),
    });
    expect(await recommendWith(b.deps, { situacion: "cena" })).toMatchObject({
      code: "unauthorized",
    });
  });

  it("si falla el guardado del historial, devuelve igualmente la respuesta", async () => {
    const { deps } = setup(async () => reply(respuesta()), {
      saveHistory: async () => ({ ok: false, code: "db_error", message: "x" }),
    });
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.historyId).toBeNull();
  });
});

describe("mapClaudeError", () => {
  const h = new Headers();
  it.each([
    [new Anthropic.AuthenticationError(401, undefined, "x", h), "api_auth"],
    [new Anthropic.PermissionDeniedError(403, undefined, "x", h), "api_auth"],
    [new Anthropic.RateLimitError(429, undefined, "x", h), "api_rate_limited"],
    [new Anthropic.InternalServerError(529, undefined, "x", h), "overloaded"],
    [new Anthropic.InternalServerError(503, undefined, "x", h), "overloaded"],
    [new Anthropic.InternalServerError(500, undefined, "x", h), "api_unavailable"],
    [new Anthropic.BadRequestError(400, undefined, "x", h), "api_error"],
    [new Anthropic.APIConnectionError({ message: "x" }), "api_unavailable"],
    [new Anthropic.APIConnectionTimeoutError(), "timeout"],
    [new Error("boom"), "api_error"],
  ])("%s → %s", (err, code) => {
    const e = mapClaudeError(err);
    expect(e.code).toBe(code);
    expect(e.message).toMatch(/[a-záéíóúñ]/i);
  });
});

describe("salida estructurada", () => {
  it("el JSON Schema exige los campos de la respuesta y no admite propiedades extra", () => {
    const s = RESPUESTA_JSON_SCHEMA as {
      type: string;
      required: string[];
      additionalProperties: boolean;
      properties: Record<string, unknown>;
    };
    expect(s.type).toBe("object");
    expect(s.additionalProperties).toBe(false);
    expect(s.required).toEqual(
      expect.arrayContaining([
        "recomendaciones",
        "eleccion_final",
        "sin_encaje_bueno",
        "comentario_general",
      ]),
    );
  });
});
