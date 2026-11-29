import { es } from "@/lib/i18n/es";

type StatusScreenProps = {
  icon?: React.ReactNode;
  title: string;
  description: string;
  children?: React.ReactNode;
};

/** Pantalla centrada para estados de error o página inexistente. */
export function StatusScreen({ icon, title, description, children }: StatusScreenProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
      <div className="animate-enter flex flex-col items-center">
        <p className="font-serif text-2xl font-medium tracking-tight">{es.app.nombre}</p>
        <div className="bg-brass my-5 h-px w-12" aria-hidden="true" />
        {icon ? (
          <div className="text-brass-text mb-4" aria-hidden="true">
            {icon}
          </div>
        ) : null}
        <h1 className="font-serif text-4xl font-medium tracking-tight text-balance">{title}</h1>
        <p className="text-muted-foreground mt-3 text-pretty">{description}</p>
        {children ? (
          <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
        ) : null}
      </div>
    </main>
  );
}
