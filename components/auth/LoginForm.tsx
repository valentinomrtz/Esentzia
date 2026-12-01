"use client";

import { useActionState, useState } from "react";
import { esAuth } from "@/lib/i18n/auth";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink } from "@/lib/auth/actions";
import type { LoginErrorCode } from "@/lib/auth/errors";
import { initialSendMagicLinkState } from "@/lib/auth/state";

type Props = { next: string; urlError: LoginErrorCode | null };

export function LoginForm({ next, urlError }: Props) {
  const [state, formAction, pending] = useActionState(sendMagicLink, initialSendMagicLinkState);
  const [dismissed, setDismissed] = useState(false);

  if (state.status === "sent" && !dismissed) {
    return (
      <div role="status" aria-live="polite" className="animate-enter text-center">
        <h2 className="font-serif text-3xl font-medium">{esAuth.enviadoTitulo}</h2>
        <p className="text-muted-foreground mt-3 text-pretty">{esAuth.enviadoTexto}</p>
        <Button variant="ghost" className="mt-6" onClick={() => setDismissed(true)}>
          {esAuth.otroCorreo}
        </Button>
      </div>
    );
  }

  const errorMessage =
    state.status === "error"
      ? esAuth.errores[state.code]
      : urlError
        ? esAuth.errores[urlError]
        : null;

  return (
    <form
      action={(fd) => {
        setDismissed(false);
        formAction(fd);
      }}
      className="space-y-4"
      aria-busy={pending}
    >
      <input type="hidden" name="next" value={next} />
      <div className="space-y-2">
        <Label htmlFor="email">{esAuth.etiquetaCorreo}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder={esAuth.placeholderCorreo}
          aria-invalid={errorMessage ? true : undefined}
          aria-describedby="login-ayuda login-error"
        />
        <p id="login-ayuda" className="text-muted-foreground text-sm">
          {esAuth.ayuda}
        </p>
      </div>
      <div id="login-error" aria-live="polite">
        {errorMessage ? (
          <p role="alert" className="text-destructive-text text-sm">
            {errorMessage}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>
        {pending ? esAuth.enviando : esAuth.enviar}
      </Button>
    </form>
  );
}
