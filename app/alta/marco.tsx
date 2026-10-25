import { Activity } from "lucide-react";

/**
 * El marco de las páginas del alta sin cuenta (`/alta`, `/alta/<código>`):
 * la marca arriba y una columna estrecha, pensada para el móvil. Vive fuera
 * de `(app)` (que exige sesión) y de `(auth)` (que echa a quien ya la tiene).
 */
export function MarcoDelAlta({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
      <header className="flex items-center gap-2 px-4 py-4 font-semibold tracking-tight">
        <span className="flex size-7 items-center justify-center rounded-md bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]">
          <Activity className="size-4" aria-hidden />
        </span>
        Entrenos
      </header>
      <main className="mx-auto w-full max-w-xl px-4 pb-16">{children}</main>
    </div>
  );
}
