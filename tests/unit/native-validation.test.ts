import { describe, expect, it } from "vitest";
import {
  esValidacion,
  nativeMessage,
  type ControlLike,
} from "@/components/coleccion/native-validation";
import { LIMITS } from "@/lib/schemas/limits";

const ok = {
  valueMissing: false,
  tooLong: false,
  rangeUnderflow: false,
  rangeOverflow: false,
  stepMismatch: false,
  badInput: false,
  patternMismatch: false,
  typeMismatch: false,
};
const el = (v: Partial<typeof ok>, extra: Omit<ControlLike, "validity"> = {}): ControlLike => ({
  validity: { ...ok, ...v },
  ...extra,
});

describe("nativeMessage", () => {
  it("campo obligatorio vacío", () => {
    expect(nativeMessage(el({ valueMissing: true }))).toBe(esValidacion.requerido);
  });
  it("texto demasiado largo usa maxLength", () => {
    expect(nativeMessage(el({ tooLong: true }, { maxLength: LIMITS.marca }))).toBe(
      `Máximo ${LIMITS.marca} caracteres.`,
    );
  });
  it("rangos numéricos", () => {
    expect(nativeMessage(el({ rangeOverflow: true }, { type: "number", max: "2100" }))).toBe(
      "El valor máximo es 2100.",
    );
    expect(nativeMessage(el({ rangeUnderflow: true }, { type: "number", min: "1700" }))).toBe(
      "El valor mínimo es 1700.",
    );
  });
  it("fechas fuera de rango", () => {
    expect(nativeMessage(el({ rangeOverflow: true }, { type: "date" }))).toBe(
      esValidacion.fechaFutura,
    );
    expect(nativeMessage(el({ rangeUnderflow: true }, { type: "date" }))).toBe(
      esValidacion.fechaAntigua,
    );
  });
  it("paso y entrada incorrecta", () => {
    expect(nativeMessage(el({ stepMismatch: true }))).toBe(esValidacion.entero);
    expect(nativeMessage(el({ badInput: true }, { type: "number" }))).toBe(esValidacion.numero);
  });
  it("patrón usa el title si existe", () => {
    expect(nativeMessage(el({ patternMismatch: true }, { title: "Solo letras" }))).toBe(
      "Solo letras",
    );
    expect(nativeMessage(el({ patternMismatch: true }))).toBe(esValidacion.formato);
  });
});
