import { Wordmark } from "@/components/brand/Wordmark";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { es } from "@/lib/i18n/es";

/** Marco público mínimo: sin navegación privada ni sesión. */
export default function CompartidoLayout({ children }: LayoutProps<"/compartido">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-border flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b px-4 pt-[env(safe-area-inset-top)] md:px-10">
        <p className="text-brass-light">
          <Wordmark size={14} />
        </p>
        <ThemeToggle />
      </header>
      <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 md:px-10">
        {children}
      </main>
      <footer className="text-muted-foreground border-border border-t px-4 py-6 text-center text-xs">
        {es.compartido.hechoCon} <span className="text-brass-text">{es.app.nombre}</span>
      </footer>
    </div>
  );
}
