import type { Metadata } from "next";
import { Suspense } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { ClearPrivateCaches } from "@/components/auth/ClearPrivateCaches";
import { LoginForm } from "@/components/auth/LoginForm";
import { parseLoginError } from "@/lib/auth/errors";
import { es } from "@/lib/i18n/es";

export const metadata: Metadata = {
  title: es.auth.titulo,
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ error?: string | string[]; next?: string | string[] }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function LoginFormWithParams({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <LoginForm next={first(params.next) ?? ""} urlError={parseLoginError(first(params.error))} />
  );
}

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="animate-enter">
      <ClearPrivateCaches />
      <header className="mb-10 text-center">
        <h1 className="text-foreground flex justify-center">
          <Wordmark size={34} className="max-w-full" />
        </h1>
        <div className="bg-brass mx-auto my-7 h-px w-16" aria-hidden="true" />
        <p className="text-muted-foreground text-sm tracking-wide text-pretty">
          {es.auth.presentacion}
        </p>
      </header>
      <Suspense fallback={null}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
