import { describe, expect, it } from "vitest";
import { mapAuthError, parseLoginError } from "@/lib/auth/errors";
import { resolveOrigin } from "@/lib/auth/origin";

describe("mapAuthError", () => {
  it("429 y códigos de rate limit → rate_limited", () => {
    expect(mapAuthError({ status: 429 })).toBe("rate_limited");
    expect(mapAuthError({ status: 400, code: "over_email_send_rate_limit" })).toBe("rate_limited");
    expect(mapAuthError({ code: "over_request_rate_limit" })).toBe("rate_limited");
  });
  it("cualquier otro → unknown", () => {
    expect(mapAuthError({ status: 500 })).toBe("unknown");
    expect(mapAuthError({ status: 422, code: "signup_disabled" })).toBe("unknown");
    expect(mapAuthError(null)).toBe("unknown");
    expect(mapAuthError(undefined)).toBe("unknown");
  });
});

describe("parseLoginError", () => {
  it("acepta solo códigos conocidos", () => {
    expect(parseLoginError("not_allowed")).toBe("not_allowed");
    expect(parseLoginError("link_invalid")).toBe("link_invalid");
    expect(parseLoginError("<script>")).toBeNull();
    expect(parseLoginError(undefined)).toBeNull();
    expect(parseLoginError(["not_allowed"])).toBeNull();
  });
});

const h = (o: Record<string, string>) => new Headers(o);

describe("resolveOrigin", () => {
  it("prefiere la cabecera origin", () => {
    expect(resolveOrigin(h({ origin: "https://app.example.com", host: "otro" }))).toBe(
      "https://app.example.com",
    );
  });
  it("usa x-forwarded-host + proto", () => {
    expect(
      resolveOrigin(h({ "x-forwarded-host": "app.example.com", "x-forwarded-proto": "https" })),
    ).toBe("https://app.example.com");
  });
  it("localhost sin proto → http", () => {
    expect(resolveOrigin(h({ host: "localhost:3000" }))).toBe("http://localhost:3000");
  });
  it("origin inválido o no http(s) cae al siguiente", () => {
    expect(resolveOrigin(h({ origin: "null", host: "localhost:3000" }))).toBe(
      "http://localhost:3000",
    );
    expect(resolveOrigin(h({ origin: "javascript:alert(1)" }), "https://site.app")).toBe(
      "https://site.app",
    );
  });
  it("fallback a NEXT_PUBLIC_SITE_URL o null", () => {
    expect(resolveOrigin(h({}), "https://site.app/")).toBe("https://site.app");
    expect(resolveOrigin(h({}), undefined)).toBeNull();
    expect(resolveOrigin(h({}), "no-es-url")).toBeNull();
  });
});
