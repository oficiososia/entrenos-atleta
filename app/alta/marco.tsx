import { NexoLogo } from "@/components/brand/nexo-logo";

/**
 * El marco de las páginas del alta sin cuenta (`/alta`, `/alta/<código>`):
 * la marca arriba y una columna estrecha, pensada para el móvil. Vive fuera
 * de `(app)` (que exige sesión) y de `(auth)` (que echa a quien ya la tiene).
 */
export function MarcoDelAlta({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
      <header className="flex items-center px-4 py-4">
        <NexoLogo size={22} />
      </header>
      <main className="mx-auto w-full max-w-xl px-4 pb-16">{children}</main>
    </div>
  );
}
