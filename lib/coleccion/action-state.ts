// Estado de las Server Actions de formularios (compatible con useActionState).
export type FieldErrors = Record<string, string[]>;

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: FieldErrors;
};

export const initialFormState: FormState = { status: "idle" };

export const formError = (message: string, fieldErrors?: FieldErrors): FormState => ({
  status: "error",
  message,
  ...(fieldErrors ? { fieldErrors } : {}),
});

export const formSuccess = (message?: string): FormState => ({
  status: "success",
  ...(message ? { message } : {}),
});

/** Primer error de un campo (para mostrarlo bajo el control). */
export const firstError = (errors: FieldErrors | undefined, field: string): string | undefined =>
  errors?.[field]?.[0];
