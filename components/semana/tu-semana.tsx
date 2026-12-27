import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { fechaCorta } from "@/components/calendario/fecha";
import { Compartido, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { duracion, type ResumenSemanal } from "@/lib/athlete/resumen-semanal";
import { hrefDeLaSemana, TU_SEMANA } from "@/lib/athlete/semana-url";
import { cn } from "@/lib/utils";

import { BarrasDeLaSemana } from "./barras";
import s from "./semana.module.css";

/**
 * «TU SEMANA» en «Hoy» (27-dic-2026): lo que llevas y lo previsto, los siete
 * días y, si puede faltar algo, dicho. Entera es un enlace a la pantalla de la
 * semana, y viaja hasta su cabeza (`TU_SEMANA`).
 *
 * Con plan se compara con lo previsto; sin plan, con la media de las semanas
 * anteriores del atleta. Nada más: la carga, los deportes y las semanas
 * pasadas están al otro lado del toque.
 */
export function TuSemana({
  resumen: r,
  sinLeer = false,
}: {
  resumen: ResumenSemanal;
  /** Las actividades no se pudieron leer: no se dice «0 min». */
  sinLeer?: boolean;
}) {
  const t = textosDeLaTarjeta(r, sinLeer);
  return (
    <Compartido nombre={TU_SEMANA}>
      <Link
        href={hrefDeLaSemana({ desde: "hoy" })}
        transitionTypes={IR_AL_DETALLE}
        className={s.tarjeta}
        aria-label={`Tu semana. ${[`${t.cifra} ${t.detalle}`, t.derecha, t.nota].filter(Boolean).join(". ")}`}
      >
        <span className={s.cabeza}>
          <span className={s.lleva}>
            <b>{t.cifra}</b> {t.detalle}
          </span>
          {t.derecha ? <span className={s.derecha}>{t.derecha}</span> : null}
          <ChevronRight className={s.chevron} aria-hidden />
        </span>
        <BarrasDeLaSemana dias={r.dias} />
        {t.nota ? <span className={s.nota}>{t.nota}</span> : null}
      </Link>
    </Compartido>
  );
}

export interface TextosDeLaTarjeta {
  /** «4:20 h». */
  cifra: string;
  /** «de 8:10 h», «previstas», «en 3 actividades». */
  detalle: string;
  /** «3 de 5 sesiones». */
  derecha: string | null;
  nota: string | null;
}

const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

/** Lo que dice la tarjeta. PURO; lo prueba `semana.test.tsx`. */
export function textosDeLaTarjeta(r: ResumenSemanal, sinLeer = false): TextosDeLaTarjeta {
  const { plan, hecho } = r.tiempo;
  const { previstas, hechas } = r.sesiones;
  const nada = hecho === 0 && hechas === 0;
  const nota = sinLeer
    ? "No hemos podido leer tus actividades"
    : r.datos.tipo === "callado"
      ? `Sin actividades desde el ${fechaCorta(r.datos.ultima)}`
      : r.datos.tipo === "ninguna"
        ? "No nos consta ninguna actividad reciente"
        : null;

  if (!r.conPlan) {
    // Un «0 min» solo si se sabe: sin leerlas, o con la importación parada, no.
    if (sinLeer || (nada && nota)) return { cifra: "Sin datos", detalle: "de esta semana", derecha: null, nota };
    return {
      cifra: duracion(hecho),
      detalle: r.actividades > 0 ? `en ${cuantas(r.actividades, "actividad", "actividades")}` : "esta semana",
      derecha: null,
      // Lo que falta manda sobre la comparación: con datos de menos no se compara.
      nota:
        nota ??
        (r.media
          ? r.media.hastaElMismoDia
            ? `A estas alturas, tu media de ${r.media.semanas} semanas es de ${duracion(r.media.segundos)}`
            : `Tu media de las ${r.media.semanas} semanas anteriores: ${duracion(r.media.segundos)}`
          : null),
    };
  }

  // Sin nada hecho y con datos que faltan, un «0 min» diría lo que no se sabe.
  if (nada && nota) {
    return plan > 0
      ? { cifra: duracion(plan), detalle: duracion(plan).endsWith("h") ? "previstas" : "previstos", derecha: cuantas(previstas, "sesión", "sesiones"), nota }
      : { cifra: cuantas(previstas, "sesión", "sesiones"), detalle: previstas === 1 ? "prevista" : "previstas", derecha: null, nota };
  }
  return {
    cifra: duracion(hecho),
    detalle: plan > 0 ? `de ${duracion(plan)}` : "esta semana",
    derecha: `${hechas} de ${cuantas(previstas, "sesión", "sesiones")}`,
    nota,
  };
}

/** La misma caja mientras llega: la cabeza de 32 y los siete días. */
export function TuSemanaEsqueleto() {
  return (
    <div className={s.tarjeta} aria-hidden>
      <span className={s.cabeza}>
        <span className={s.hueso} style={{ width: 148, height: 22 }} />
        <span className={cn(s.hueso, s.derecha)} style={{ width: 92, height: 14 }} />
      </span>
      <span className={s.dias}>
        {[0.5, 0.8, 0.35, 0.7, 0.25, 1, 0.6].map((a, i) => (
          <span key={i} className={s.dia}>
            <span className={s.pista}>
              <i className={s.previsto} style={{ height: `${a * 100}%` }} />
            </span>
            <span className={s.inicial}>
              <span className={s.hueso} style={{ width: 8, height: 9 }} />
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}
