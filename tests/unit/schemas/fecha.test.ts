import { afterEach, describe, expect, it, vi } from "vitest";
import { fechaMaxima, fechaSchema } from "@/lib/schemas/common";
import { collectionItemInsertSchema, usageLogInsertSchema } from "@/lib/schemas";

const ITEM = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";

afterEach(() => {
  vi.useRealTimers();
});

describe("fechaMaxima", () => {
  it("es mañana en Europe/Madrid", () => {
    // 23:30 UTC del 30/11 = 00:30 del 1/12 en Madrid (UTC+1) → máximo el 2/12.
    expect(fechaMaxima(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-02");
    expect(fechaMaxima(new Date("2026-11-30T10:00:00Z"))).toBe("2026-12-01");
    // Cambio de mes y de año.
    expect(fechaMaxima(new Date("2026-12-31T12:00:00Z"))).toBe("2027-01-01");
  });
});

describe("fechaSchema", () => {
  it("admite hoy y mañana (margen de zona horaria) y rechaza pasado mañana", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
    expect(fechaSchema.safeParse("2026-11-30").success).toBe(true);
    expect(fechaSchema.safeParse("2026-12-01").success).toBe(true);
    const r = fechaSchema.safeParse("2026-12-02");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("La fecha no puede ser futura");
  });

  it("se aplica a la fecha de uso y a la de compra", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
    expect(
      usageLogInsertSchema.safeParse({ collection_item_id: ITEM, fecha: "2027-01-01" }).success,
    ).toBe(false);
    expect(
      collectionItemInsertSchema.safeParse({ fragrance_id: ITEM, fecha_compra: "2027-01-01" })
        .success,
    ).toBe(false);
    expect(
      collectionItemInsertSchema.safeParse({ fragrance_id: ITEM, fecha_compra: "2026-11-01" })
        .success,
    ).toBe(true);
  });
});
