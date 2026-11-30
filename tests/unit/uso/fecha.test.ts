import { describe, expect, it } from "vitest";
import { hoyMadrid } from "@/lib/fecha";

describe("hoyMadrid", () => {
  it("usa la fecha de Madrid, no la UTC", () => {
    expect(hoyMadrid(new Date("2026-11-29T23:30:00Z"))).toBe("2026-11-30");
    expect(hoyMadrid(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(hoyMadrid(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
});
