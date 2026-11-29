import { LogOut } from "lucide-react";

import { signOut } from "@/lib/auth/actions";
import { es } from "@/lib/i18n/es";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="text-muted-foreground hover:text-foreground flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors"
      >
        <LogOut strokeWidth={1.5} className="size-5" aria-hidden="true" />
        <span>{es.auth.cerrarSesion}</span>
      </button>
    </form>
  );
}
