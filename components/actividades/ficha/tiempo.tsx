import type { ClimaDeActividad } from "@/lib/meteo/historico";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { formatNumber } from "@/lib/format";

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
/** Sin «-0». */
const entero = (v: number) => String(Math.round(v) || 0).replace("-", "\u2212");

export function ElTiempoQueHizo({ clima }: { clima: ClimaDeActividad }) {
  const viento = Math.round(clima.vientoKmh);
  const de = viento > 0 ? rumbo(clima.vientoDirGrados) : null;
  const filas: Array<[string, string]> = [
    ["Índice de calor (WBGT)", `${clima.wbgtConfianza === "baja" ? "≈ " : ""}${formatNumber(clima.wbgtC, 1).replace("-", "\u2212")} °C`],
    ...(clima.rachaKmh != null ? ([["Rachas de viento", `${Math.round(clima.rachaKmh)} km/h`]] as Array<[string, string]>) : []),
    ...(clima.nubosidadPct != null ? ([["Nubes", `${Math.round(clima.nubosidadPct)} %`]] as Array<[string, string]>) : []),
  ];
  return (
    <div data-pieza="tiempo">
      <Seccion id="tiempo" titulo="El tiempo que hizo" className={s.tiempo}>
        <dl className={s.cifrasDelTiempo}>
          <div>
            <dt>Temperatura</dt>
            <dd>
              <b>{entero(clima.temperaturaC)}</b>
              <em>°C</em>
            </dd>
          </div>
          <div>
            <dt>
              {de ? (
                <>
                  Viento del <abbr title={NOMBRE_DEL_RUMBO[de]}>{de}</abbr>
                </>
              ) : (
                "Viento"
              )}
            </dt>
            <dd>
              <b>{viento}</b>
              <em>km/h</em>
            </dd>
          </div>
          <div>
            <dt>Humedad</dt>
            <dd>
              <b>{Math.round(clima.humedadPct)}</b>
              <em>%</em>
            </dd>
          </div>
        </dl>
        <dl className={s.filasSimples}>
          {filas.map(([nombre, valor]) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>
                <b>{valor}</b>
              </dd>
            </div>
          ))}
        </dl>
      </Seccion>
      <p className={s.creditoDelTiempo}>
        <span>Dato de las {clima.hora.slice(11, 16)} UTC.</span>
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
          {ATRIBUCION_OPEN_METEO_ENLACE}
        </a>
      </p>
    </div>
  );
}
