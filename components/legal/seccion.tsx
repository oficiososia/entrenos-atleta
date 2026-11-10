/**
 * Una sección numerada de un texto legal (política de privacidad, términos de
 * uso). Vive aquí para que las dos páginas legales pinten igual sin copiarse.
 * Lleva el `id` al que apunta el índice de `<MarcoLegal>` (`idDeSeccion`), con
 * `scroll-margin` para que el título no quede pegado al borde al saltar. El
 * tamaño y el color del texto los pone la tarjeta de `<MarcoLegal>`.
 */
export function idDeSeccion(n: number): string {
  return `apartado-${n}`;
}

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
    <section id={idDeSeccion(n)} className="flex scroll-mt-6 flex-col gap-2.5">
      <h2 className="text-[length:var(--fs-5)] font-extrabold leading-snug text-[color:var(--color-fg)]">
        {n}. {titulo}
      </h2>
      <div className="flex flex-col gap-2.5">{children}</div>
    </section>
  );
}
