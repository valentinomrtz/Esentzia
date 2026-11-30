import { describe, expect, it, vi } from "vitest";
import type { RecommendDeps } from "@/lib/ai/recommend";
import { recomendacionRespuestaSchema } from "@/lib/ai/schemas";
import { item, uuid } from "./fixtures";

vi.mock("server-only", () => ({}));

const { createGeminiProvider, toGeminiSchema, GEMINI_ENDPOINT, GEMINI_DEFAULT_MODEL } =
  await import("@/lib/ai/llm/gemini");
const { getLlmProvider } = await import("@/lib/ai/llm");
const { callerFromProvider } = await import("@/lib/ai/llm/caller");
const { recommendWith } = await import("@/lib/ai/recommend");
const { mapClaudeError } = await import("@/lib/ai/errors");
const { motorDeModelo } = await import("@/lib/ai/motor");
const { z } = await import("zod");

const salida = (text: string, status = "completed", model = "gemini-3.8-flash") => ({
  status,
  model,
  steps: [{ type: "model_output", content: [{ type: "text", text }] }],
});
const resp = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const schema = z.object({ a: z.string().min(1).max(5), b: z.number().nullable() });
const req = { system: "SYS", user: "USR", schema, maxOutputTokens: 123, timeoutMs: 5000 };
const sleep = async () => {};
const prov = (f: typeof fetch) => createGeminiProvider("k-test", "gemini-x", { fetch: f, sleep });

describe("Gemini: petición", () => {
  it("cabeceras, endpoint, system, límite de tokens y schema compatible", async () => {
    const f = vi.fn(async () => resp(salida('{"a":"x","b":null}')));
    await prov(f as unknown as typeof fetch).generateJson(req);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GEMINI_ENDPOINT);
    const h = init.headers as Record<string, string>;
    expect(h["x-goog-api-key"]).toBe("k-test");
    expect(h["Api-Revision"]).toBeTruthy();
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      model: "gemini-x",
      input: "USR",
      system_instruction: "SYS",
      generation_config: { max_output_tokens: 123 },
      response_format: { type: "text", mime_type: "application/json" },
    });
    const s = body.response_format.schema;
    expect(s.properties.b.type).toEqual(["number", "null"]);
    expect(JSON.stringify(s)).not.toMatch(/\$schema|minLength|maxLength|anyOf/);
  });

  it("toGeminiSchema del recomendador no contiene claves no admitidas", () => {
    const s = JSON.stringify(toGeminiSchema(recomendacionRespuestaSchema));
    expect(s).not.toMatch(/\$schema|"pattern"|minLength|maxLength|anyOf|"uuid"/);
    expect(s).toContain("collection_item_id");
  });
});

describe("Gemini: respuesta y errores", () => {
  it("parsea el JSON de model_output", async () => {
    const f = async () => resp(salida('{"a":"x","b":1}', "completed", "gemini-3.8-flash"));
    const r = await prov(f as unknown as typeof fetch).generateJson(req);
    expect(r).toEqual({ data: { a: "x", b: 1 }, modelo: "gemini-3.8-flash", stop: "ok" });
  });

  it("incomplete → max_tokens; sin texto → refusal; JSON roto → texto crudo", async () => {
    const mk = (b: unknown) => prov((async () => resp(b)) as unknown as typeof fetch);
    expect((await mk(salida("{", "incomplete")).generateJson(req)).stop).toBe("max_tokens");
    expect((await mk(salida("")).generateJson(req)).stop).toBe("refusal");
    expect((await mk(salida("no json")).generateJson(req)).data).toBe("no json");
  });

  it.each([
    [429, "api_rate_limited"],
    [503, "overloaded"],
    [401, "api_auth"],
    [403, "api_auth"],
    [504, "timeout"],
    [500, "api_unavailable"],
    [400, "api_error"],
  ])("HTTP %i → %s", async (status, code) => {
    const f = vi.fn(async () => resp({ error: { message: "secreto" } }, status));
    const err = await prov(f as unknown as typeof fetch)
      .generateJson({ ...req, maxRetries: 0 })
      .catch((e) => e);
    expect(mapClaudeError(err).code).toBe(code);
    expect(mapClaudeError(err).message).not.toContain("secreto");
  });

  it("reintenta una vez el 503 y no el 429", async () => {
    const f503 = vi
      .fn()
      .mockResolvedValueOnce(resp({}, 503))
      .mockResolvedValueOnce(resp(salida('{"a":"x","b":null}')));
    const r = await prov(f503 as unknown as typeof fetch).generateJson(req);
    expect(r.stop).toBe("ok");
    expect(f503).toHaveBeenCalledTimes(2);
    const f429 = vi.fn(async () => resp({}, 429));
    await prov(f429 as unknown as typeof fetch)
      .generateJson(req)
      .catch(() => {});
    expect(f429).toHaveBeenCalledTimes(1);
  });

  it("timeout y fallo de red", async () => {
    const t = Object.assign(new Error("t"), { name: "TimeoutError" });
    const e1 = await prov((async () => Promise.reject(t)) as unknown as typeof fetch)
      .generateJson({ ...req, maxRetries: 0 })
      .catch((e) => e);
    expect(mapClaudeError(e1).code).toBe("timeout");
    const e2 = await prov((async () => Promise.reject(new TypeError("fetch failed"))) as never)
      .generateJson({ ...req, maxRetries: 0 })
      .catch((e) => e);
    expect(mapClaudeError(e2).code).toBe("api_unavailable");
  });
});

describe("getLlmProvider", () => {
  it("selecciona según AI_PROVIDER y claves", () => {
    expect(getLlmProvider({})).toBeNull();
    expect(
      getLlmProvider({ aiProvider: "reglas", anthropicApiKey: "a", geminiApiKey: "g" }),
    ).toBeNull();
    expect(getLlmProvider({ aiProvider: "gemini" })).toBeNull();
    expect(getLlmProvider({ aiProvider: "claude", geminiApiKey: "g" })).toBeNull();
    const g = getLlmProvider({ aiProvider: "gemini", geminiApiKey: "g" });
    expect(g).toMatchObject({ id: "gemini", model: GEMINI_DEFAULT_MODEL });
    expect(
      getLlmProvider({ aiProvider: "gemini", geminiApiKey: "g", geminiModel: "m" })?.model,
    ).toBe("m");
    expect(getLlmProvider({ aiProvider: "claude", anthropicApiKey: "a" })?.id).toBe("claude");
    // Compatibilidad: sin AI_PROVIDER pero con clave de Anthropic → Claude.
    expect(getLlmProvider({ anthropicApiKey: "a" })?.id).toBe("claude");
  });

  it("motorDeModelo", () => {
    expect(motorDeModelo("reglas")).toBe("reglas");
    expect(motorDeModelo("gemini-3.8-flash")).toBe("gemini");
    expect(motorDeModelo("claude-opus-5-5")).toBe("claude");
  });
});

describe("recomendador con Gemini", () => {
  const A = item({ marca: "Terre", nombre: "Hermès" });
  const B = item({ marca: "Dior", nombre: "Homme" });
  const rec = (id: string, p: number) => ({
    collection_item_id: id,
    puntuacion_encaje: p,
    justificacion_notas: "Notas cítricas y amaderadas.",
    justificacion_personal: "Le diste un 5.",
    advertencia: null,
  });
  const ok = {
    recomendaciones: [rec(A.id, 90), rec(B.id, 70)],
    eleccion_final: { collection_item_id: A.id, frase: "Tu apuesta segura." },
    sin_encaje_bueno: false,
    comentario_general: "Aplica con moderación.",
  };

  function setup(f: typeof fetch) {
    const provider = createGeminiProvider("k", "gemini-3.8-flash", { fetch: f, sleep });
    const saved: unknown[] = [];
    const deps: RecommendDeps = {
      apiKey: provider.id,
      motor: provider.id,
      model: provider.model,
      createCaller: () =>
        callerFromProvider(provider, {
          schema: recomendacionRespuestaSchema,
          maxOutputTokens: 1000,
          timeoutMs: 1000,
        }),
      loadData: async () => ({ ok: true, data: { items: [A, B], usos: [] } }),
      saveHistory: async (i) => {
        saved.push(i);
        return { ok: true, data: { id: uuid(1) } };
      },
      now: () => new Date("2026-11-29T20:00:00Z"),
    };
    return { deps, saved };
  }

  it("éxito → motor gemini y modelo real en el historial", async () => {
    const f = vi.fn(async () => resp(salida(JSON.stringify(ok))));
    const { deps, saved } = setup(f as unknown as typeof fetch);
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.motor).toBe("gemini");
    expect(saved[0]).toMatchObject({ modelo: "gemini-3.8-flash" });
    const body = JSON.parse(
      (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    );
    expect(body.input).toContain("cena formal");
  });

  it("inválido → un reintento y éxito", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        resp(salida(JSON.stringify({ ...ok, recomendaciones: [rec(uuid(999), 90)] }))),
      )
      .mockResolvedValueOnce(resp(salida(JSON.stringify(ok))));
    const { deps } = setup(f as unknown as typeof fetch);
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.ok && r.data.motor).toBe("gemini");
  });

  it("429 → cae a reglas", async () => {
    const f = vi.fn(async () => resp({}, 429));
    const { deps, saved } = setup(f as unknown as typeof fetch);
    const r = await recommendWith(deps, { situacion: "cena formal" });
    expect(r.ok && r.data.motor).toBe("reglas");
    expect(saved[0]).toMatchObject({ modelo: "reglas" });
  });
});
