import Link from "next/link";

import s from "./acceso-para-animar.module.css";

/**
 * La entrada a «Para quien te anima» (F6) encima del informe de Nexo
 * (`app/informe-carrera/[id]`): una tira fina, fuera del pintor del informe (no
 * empuja sus botones) y que no sale al imprimir.
 */
export function AccesoParaAnimar({ informeId }: { informeId: string }) {
  return (
    <div className={s.tira}>
      <Link href={`/informe-carrera/${informeId}/animadores`} className={s.enlace}>
        <span className={s.texto}>
          <strong>¿Vienen a animarte?</strong> Comparte dónde y a qué hora verte.
        </span>
        <span aria-hidden="true" className={s.flecha}>
          →
        </span>
      </Link>
    </div>
  );
}
