import type { ReactNode } from "react";

import type { ClimaDeActividad } from "@/lib/meteo/historico";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { Seccion } from "./ficha";
import s from "./ficha.module.css";

/**
 * «EL TIEMPO QUE HIZO» (23-dic-2026): el clima de la salida en el idioma de la
 * ficha. Las tres cifras que importan al salir a entrenar (temperatura, viento
 * con su rumbo y humedad) van grandes, en una fila; el índice de calor, las
 * rachas y las nubes, debajo, en filas llanas. El crédito de Open-Meteo (lo
 * pide su licencia) es una línea pequeña al pie.
 *
 * Solo pinta: el dato llega de `lib/actividades/clima-queries.ts`. Una salida
 * bajo techo no trae clima y esta sección no existe.
 *
 * El clima llega DESPUÉS que la ficha (si no está guardado hay que pedírselo a
 * Open-Meteo): mientras, `HuecoDelTiempo` guarda el sitio. Las dos pintan
 * `CuerpoDelTiempo`, así que miden lo mismo sin tener que repetir ningún alto.
 */

const RUMBOS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"] as const;
const NOMBRE_DEL_RUMBO: Readonly<Record<(typeof RUMBOS)[number], string>> = {
  N: "norte",
  NE: "nordeste",
  E: "este",
  SE: "sureste",
  S: "sur",
  SO: "suroeste",
  O: "oeste",
  NO: "noroeste",
};
/** De dónde viene el viento (0° = norte), en ocho rumbos. */
const rumbo = (g: number) => RUMBOS[Math.round((((g % 360) + 360) % 360) / 45) % 8];
const WBGT = "Índice de calor (WBGT)";
const RACHAS = "Rachas de viento";
const NUBES = "Nubes";
/** Sin «-0». */
const entero = (v: number) => String(Math.round(v) || 0).replace("-", "\u2212");

/** Las tres cifras, las filas y el crédito. `porLlegar`: las mismas cajas con los valores tapados y fuera del lector de pantalla. */
function CuerpoDelTiempo({
  temperatura,
  viento,
  nombreDelViento,
  humedad,
  filas,
  hora,
  porLlegar = false,
}: {
  temperatura: string;
  viento: string;
  nombreDelViento: ReactNode;
  humedad: string;
  filas: Array<[string, string]>;
  /** En el reloj del atleta («6:40»). `null` si no se sabe: se dice sin hora. */
  hora: string | null;
  porLlegar?: boolean;
}) {
  const valor = porLlegar ? cn("esqueleto", s.valorPorLlegar) : undefined;
  const oculto = porLlegar || undefined;
  return (
    <>
      <Seccion id="tiempo" titulo="El tiempo que hizo" className={s.tiempo}>
        <dl className={s.cifrasDelTiempo} aria-hidden={oculto}>
          <div>
            <dt>Temperatura</dt>
            <dd>
              <b className={valor}>{temperatura}</b>
              <em>°C</em>
            </dd>
          </div>
          <div>
            <dt>{nombreDelViento}</dt>
            <dd>
              <b className={valor}>{viento}</b>
              <em>km/h</em>
            </dd>
          </div>
          <div>
            <dt>Humedad</dt>
            <dd>
              <b className={valor}>{humedad}</b>
              <em>%</em>
            </dd>
          </div>
        </dl>
        <dl className={s.filasSimples} aria-hidden={oculto}>
          {filas.map(([nombre, v]) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>
                <b className={valor}>{v}</b>
              </dd>
            </div>
          ))}
        </dl>
      </Seccion>
      <p className={cn(s.creditoDelTiempo, porLlegar && s.creditoPorLlegar)} aria-hidden={oculto}>
        <span>{hora == null ? "Dato de la hora de salida." : `Dato de ${/^1:/.test(hora) ? "la" : "las"} ${hora}.`}</span>
        <a href={porLlegar ? undefined : "https://open-meteo.com/"} target="_blank" rel="noopener noreferrer">
          {ATRIBUCION_OPEN_METEO_ENLACE}
        </a>
      </p>
    </>
  );
}

/** El sitio del clima mientras llega: los nombres de verdad, los valores tapados. */
export function HuecoDelTiempo() {
  return (
    <div data-hueco="tiempo" aria-busy="true">
      <CuerpoDelTiempo
        porLlegar
        temperatura="00"
        viento="00"
        nombreDelViento="Viento"
        humedad="00"
        filas={[
          [WBGT, "00,0 °C"],
          [RACHAS, "00 km/h"],
          [NUBES, "00 %"],
        ]}
        hora="00:00"
      />
    </div>
  );
}

/** `hora`: la del clima en el reloj del atleta (`horaDelReloj`), que `clima.hora` va en UTC. */
export function ElTiempoQueHizo({ clima, hora }: { clima: ClimaDeActividad; hora: string | null }) {
  const viento = Math.round(clima.vientoKmh);
  const de = viento > 0 ? rumbo(clima.vientoDirGrados) : null;
  const filas: Array<[string, string]> = [
    [WBGT, `${clima.wbgtConfianza === "baja" ? "≈ " : ""}${formatNumber(clima.wbgtC, 1).replace("-", "\u2212")} °C`],
    ...(clima.rachaKmh != null ? ([[RACHAS, `${Math.round(clima.rachaKmh)} km/h`]] as Array<[string, string]>) : []),
    ...(clima.nubosidadPct != null ? ([[NUBES, `${Math.round(clima.nubosidadPct)} %`]] as Array<[string, string]>) : []),
  ];
  return (
    <div data-pieza="tiempo">
      <CuerpoDelTiempo
        temperatura={entero(clima.temperaturaC)}
        viento={String(viento)}
        nombreDelViento={
          de ? (
            <>
              Viento del <abbr title={NOMBRE_DEL_RUMBO[de]}>{de}</abbr>
            </>
          ) : (
            "Viento"
          )
        }
        humedad={String(Math.round(clima.humedadPct))}
        filas={filas}
        hora={hora}
      />
    </div>
  );
}
