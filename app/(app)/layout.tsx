import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/SignOutButton";
import { PageSkeleton } from "@/components/layout/PageSkeleton";
import { AppShell } from "@/components/layout/AppShell";
import { getAllowedUser } from "@/lib/auth/session";

/** Defensa en profundidad además del proxy: comprueba sesión y allowlist. */
async function AuthGate({ children }: { children: React.ReactNode }) {
  const user = await getAllowedUser();
  if (!user) redirect("/auth/signout?reason=not_allowed");
  return children;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell footerSlot={<SignOutButton />}>
      <Suspense fallback={<PageSkeleton />}>
        <AuthGate>{children}</AuthGate>
      </Suspense>
    </AppShell>
  );
}
