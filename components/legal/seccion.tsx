/**
 * Una sección numerada de un texto legal (política de privacidad, términos de
 * uso). Vive aquí para que las dos páginas legales pinten igual sin copiarse.
 */
export function Seccion({
  n,
  titulo,
  children,
}: {
  n: number;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-[color:var(--color-fg)]">
        {n}. {titulo}
      </h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
        {children}
      </div>
    </section>
  );
}
