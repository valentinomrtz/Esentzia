import { Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { esNav } from "@/lib/i18n/nav";

import { Wordmark } from "@/components/brand/Wordmark";
import { NavLinks } from "@/components/layout/NavLinks";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";

type AppShellProps = {
  children: React.ReactNode;
  /** Zona inferior de la navegación lateral (T5: botón de cerrar sesión). */
  footerSlot?: React.ReactNode;
};

export function AppShell({ children, footerSlot }: AppShellProps) {
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#contenido"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:px-4 focus:py-3 focus:text-sm"
      >
        {esNav.saltar}
      </a>

      {/* Navegación lateral (md+) */}
      <aside className="border-border sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r px-4 py-8 md:flex">
        <Link href="/" className="text-brass-light mb-10 block px-3">
          <Wordmark size={16} />
        </Link>
        <nav aria-label={esNav.principal}>
          {/* NavLinks usa usePathname: con Cache Components debe ir en Suspense. */}
          <Suspense fallback={null}>
            <NavLinks variant="side" />
          </Suspense>
        </nav>
        <div className="mt-auto">
          <Link
            href="/ajustes"
            className="text-muted-foreground hover:text-foreground mb-2 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors"
          >
            <Settings strokeWidth={1.5} className="size-6" aria-hidden="true" />
            <span>{esNav.ajustes}</span>
          </Link>
          <ThemeToggle variant="grupo" className="mb-2 px-1" />
          {footerSlot}
        </div>
      </aside>

      {/* Cabecera móvil fina: nombre y zona de sesión */}
      {footerSlot ? (
        <header className="border-border bg-background/95 fixed inset-x-0 top-0 z-30 flex h-[calc(3rem+env(safe-area-inset-top))] items-center justify-between border-b px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
          <Link href="/" className="text-brass-light">
            <Wordmark size={13} />
          </Link>
          <div className="flex items-center">
            <Link
              href="/ajustes"
              aria-label={esNav.ajustes}
              className="text-muted-foreground hover:text-foreground flex size-11 items-center justify-center rounded-lg transition-colors"
            >
              <Settings strokeWidth={1.5} className="size-5" aria-hidden="true" />
            </Link>
            <ThemeToggle />
            {footerSlot}
          </div>
        </header>
      ) : null}

      <main
        id="contenido"
        tabIndex={-1}
        className={cn(
          "mx-auto w-full max-w-3xl flex-1 px-4 pb-28 outline-none md:px-10 md:pt-14 md:pb-16",
          footerSlot ? "pt-[calc(5rem+env(safe-area-inset-top))]" : "pt-10",
        )}
      >
        {children}
      </main>

      {/* Navegación inferior (móvil) */}
      <nav
        aria-label={esNav.principal}
        className="border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Suspense fallback={null}>
          <NavLinks variant="bottom" />
        </Suspense>
      </nav>
    </div>
  );
}
