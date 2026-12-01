import { describe, expect, it } from "vitest";
import { sendMagicLinkSchema, signOutReasonSchema } from "@/lib/auth/input";
import { safeNextPath } from "@/lib/auth/redirect";

describe("sendMagicLinkSchema", () => {
  it("normaliza el correo", () => {
    const r = sendMagicLinkSchema.parse({ email: "  Yo@Example.COM ", next: "/coleccion" });
    expect(r).toEqual({ email: "yo@example.com", next: "/coleccion" });
  });

  it("un `next` demasiado largo no invalida el correo; safeNextPath lo descarta", () => {
    const r = sendMagicLinkSchema.safeParse({
      email: "yo@example.com",
      next: `/${"x".repeat(5000)}`,
    });
    expect(r.success).toBe(true);
    expect(safeNextPath(r.data?.next)).toBe("/");
  });

  it("un `next` que no es texto (p. ej. un File) se ignora", () => {
    const r = sendMagicLinkSchema.safeParse({ email: "yo@example.com", next: new Blob(["x"]) });
    expect(r.success).toBe(true);
    expect(r.data?.next).toBeUndefined();
  });

  it("sin `next` sigue siendo válido", () => {
    expect(sendMagicLinkSchema.safeParse({ email: "yo@example.com" }).success).toBe(true);
  });

  it("rechaza correos inválidos", () => {
    expect(sendMagicLinkSchema.safeParse({ email: "no-es-correo", next: "/" }).success).toBe(false);
    expect(sendMagicLinkSchema.safeParse({ email: null }).success).toBe(false);
  });
});

describe("signOutReasonSchema", () => {
  it("acepta not_allowed", () => {
    expect(signOutReasonSchema.parse("not_allowed")).toBe("not_allowed");
  });
  it("cualquier otro valor o ausencia → sin motivo", () => {
    expect(signOutReasonSchema.parse(undefined)).toBeUndefined();
    expect(signOutReasonSchema.parse("link_invalid")).toBeUndefined();
    expect(signOutReasonSchema.parse("<script>")).toBeUndefined();
  });
});
