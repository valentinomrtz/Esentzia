import { ThemeToggle } from "@/components/layout/ThemeToggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <ThemeToggle className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2" />
      {children}
    </main>
  );
}
