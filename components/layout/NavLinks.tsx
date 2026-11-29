"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarPlus, Heart, Layers, Sparkles, SquareDashed, type LucideIcon } from "lucide-react";

import { es } from "@/lib/i18n/es";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const items: NavItem[] = [
  { href: "/", label: es.nav.inicio, icon: Sparkles },
  { href: "/coleccion", label: es.nav.coleccion, icon: Layers },
  { href: "/registrar", label: es.nav.registrar, icon: CalendarPlus },
  { href: "/huecos", label: es.nav.huecos, icon: SquareDashed },
  { href: "/deseos", label: es.nav.deseos, icon: Heart },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

/** Barra inferior (móvil) o lista lateral (md+), según `variant`. */
export function NavLinks({ variant }: { variant: "bottom" | "side" }) {
  const pathname = usePathname();
  const bottom = variant === "bottom";

  return (
    <ul className={bottom ? "grid grid-cols-5" : "flex flex-col gap-1"}>
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center transition-colors",
                bottom
                  ? "min-h-14 flex-col justify-center gap-1 px-1 py-2 text-[0.6875rem] tracking-wide"
                  : "min-h-11 gap-3 rounded-lg px-3 text-sm",
                active
                  ? cn("text-foreground", !bottom && "bg-accent")
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon
                strokeWidth={1.5}
                className={cn("size-6", active && "text-brass-text")}
                aria-hidden="true"
              />
              <span className={active ? "font-medium" : undefined}>{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
