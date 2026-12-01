// Validación nativa del navegador (sin Zod en el cliente, ver docs/lighthouse.md): los atributos
// `required`, `min`, `max`, `step`, `maxLength`… de cada control avisan antes del envío. Los
// esquemas Zod del servidor siguen siendo la validación real.
import { useCallback, useRef, useState, type FormEvent } from "react";
import type { FieldErrors } from "@/lib/coleccion/action-state";

/** Textos en español de los avisos nativos (los límites salen de los atributos del control). */
export const esValidacion = {
  requerido: "Rellena este campo.",
  demasiadoLargo: (max: number) => `Máximo ${max} caracteres.`,
  minimo: (min: string) => `El valor mínimo es ${min}.`,
  maximo: (max: string) => `El valor máximo es ${max}.`,
  entero: "Introduce un número entero.",
  numero: "Introduce un número válido.",
  fechaFutura: "La fecha no puede ser futura.",
  fechaAntigua: "La fecha es demasiado antigua.",
  fechaInvalida: "Fecha no válida.",
  formato: "El formato no es válido.",
  invalido: "Valor no válido.",
} as const;

export type ControlLike = {
  validity: Pick<
    ValidityState,
    | "valueMissing"
    | "tooLong"
    | "rangeUnderflow"
    | "rangeOverflow"
    | "stepMismatch"
    | "badInput"
    | "patternMismatch"
    | "typeMismatch"
  >;
  type?: string;
  maxLength?: number;
  min?: string;
  max?: string;
  title?: string;
};

const t = esValidacion;

/** Mensaje en español para el estado de validez de un control. */
export function nativeMessage(el: ControlLike): string {
  const v = el.validity;
  const esFecha = el.type === "date";
  if (v.valueMissing) return t.requerido;
  if (v.tooLong) return t.demasiadoLargo(el.maxLength ?? 0);
  if (v.rangeOverflow) return esFecha ? t.fechaFutura : t.maximo(el.max ?? "");
  if (v.rangeUnderflow) return esFecha ? t.fechaAntigua : t.minimo(el.min ?? "");
  if (v.stepMismatch) return t.entero;
  if (v.badInput) return esFecha ? t.fechaInvalida : t.numero;
  if (v.patternMismatch) return el.title || t.formato;
  return t.invalido;
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Avisos antes del envío con validación nativa. Se añade `formProps` al `<form>` (sin
 * `noValidate`). Se cancela la burbuja del navegador y se muestra el mensaje bajo el campo
 * (`aria-invalid` + `aria-describedby`), con el foco en el primer campo con error.
 * `merge(serverErrors)` combina estos avisos con los del servidor (los del cliente mandan).
 */
export function useNativeValidation() {
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const batch = useRef<{ errors: FieldErrors; first: Control } | null>(null);

  const onInvalidCapture = useCallback((e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const el = e.target as Control;
    const key = el.name || el.id;
    if (!key) return;
    const message = nativeMessage(el);
    if (batch.current) {
      batch.current.errors[key] = [message];
      return;
    }
    batch.current = { errors: { [key]: [message] }, first: el };
    // Los eventos `invalid` de un mismo envío llegan seguidos: se recogen y se aplican juntos.
    queueMicrotask(() => {
      const b = batch.current;
      batch.current = null;
      if (!b) return;
      setClientErrors(b.errors);
      b.first.focus();
    });
  }, []);

  const onInput = useCallback((e: FormEvent<HTMLFormElement>) => {
    const el = e.target as Control;
    const key = el.name || el.id;
    if (!key) return;
    setClientErrors((prev) => {
      if (!(key in prev)) return prev;
      const resto = { ...prev };
      delete resto[key];
      return resto;
    });
  }, []);

  const onSubmit = useCallback(() => {
    setClientErrors((prev) => (Object.keys(prev).length ? {} : prev));
  }, []);

  const merge = (server?: FieldErrors): FieldErrors | undefined =>
    Object.keys(clientErrors).length ? { ...server, ...clientErrors } : server;

  return { formProps: { onInvalidCapture, onInput, onSubmit }, merge };
}
