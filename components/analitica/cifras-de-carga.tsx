import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { formaConTendencia, type CifraDeForma } from "@/lib/athlete/panel-de-hoy";

import s from "@/components/analitica/analitica.module.css";

/**
 * CTL, ATL y TSB de hoy en la cabecera de Analítica (estilo iPhone,
 * 20-dic-2026). Las MISMAS cifras que «Tu forma» de Hoy (`formaConTendencia`
 * sobre el mismo PMC, que está en caché): solo cambia dónde se ven. Sin PMC,
 * nada: la cabecera se queda con su título.
 */
const CIFRAS = [
  { k: "ctl", etiqueta: "Forma · CTL", detalle: "Lo que llevas entrenado (42 días)", muestra: "var(--cifra-ctl)" },
  { k: "atl", etiqueta: "Fatiga · ATL", detalle: "Lo de los últimos 7 días", muestra: "var(--cifra-atl)" },
  { k: "tsb", etiqueta: "Frescura · TSB", detalle: "Forma menos fatiga", muestra: "var(--cifra-tsb)" },
] as const;

function conSigno(n: number): string {
  return n > 0 ? `+${n}` : String(n).replace("-", "−");
}

function Tendencia({ c }: { c: CifraDeForma }) {
  if (c.delta === null || c.delta === 0) return null;
  return (
    <span className={s.cifraTendencia} title="Cambio en 7 días">
      {conSigno(c.delta)} en 7 días
    </span>
  );
}

export async function CifrasDeCarga({ athleteId }: { athleteId: string }) {
  const pmc = await getPmcForecastForAthlete(athleteId, 90, 60).catch(() => null);
  const forma = pmc ? formaConTendencia(pmc.historical) : null;
  if (!forma) return null;
  return (
    <dl className={s.cifrasCabecera} aria-label="Tu carga hoy">
      {CIFRAS.map(({ k, etiqueta, detalle, muestra }) => (
        <div key={k} className={s.cifraCabecera}>
          <dt className={s.cifraEtiqueta}>
            <span aria-hidden className={s.cifraMuestra} style={{ background: muestra }} />
            {etiqueta}
          </dt>
          <dd className={s.cifraValor}>
            <span className="cifra">{k === "tsb" ? conSigno(forma[k].valor) : forma[k].valor}</span>
            <Tendencia c={forma[k]} />
          </dd>
          <dd className={s.cifraDetalle}>{detalle}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * La silueta de las tres cifras (transiciones, 23-dic-2026): las MISMAS
 * baldosas, con sus rótulos de verdad, y en el sitio de la cifra y de la
 * pastilla de tendencia un hueco translúcido del mismo tamaño (el texto va
 * dentro, transparente, para que mida lo mismo). Sin ella, la cabecera crecía
 * ~190 px al llegar el PMC y empujaba la pantalla entera hacia abajo. La usan
 * el `loading.tsx` de Analítica y el `<Suspense>` de la cabecera.
 */
export function CifrasDeCargaEsqueleto() {
  return (
    <dl className={s.cifrasCabecera} aria-hidden>
      {CIFRAS.map(({ k, etiqueta, detalle, muestra }) => (
        <div key={k} className={s.cifraCabecera}>
          <dt className={s.cifraEtiqueta}>
            <span className={s.cifraMuestra} style={{ background: muestra }} />
            {etiqueta}
          </dt>
          <dd className={s.cifraValor}>
            <span className={`cifra ${s.cifraHueco}`}>00</span>
            <span className={`${s.cifraTendencia} ${s.cifraHueco}`}>+0 en 7 días</span>
          </dd>
          <dd className={s.cifraDetalle}>{detalle}</dd>
        </div>
      ))}
    </dl>
  );
}
