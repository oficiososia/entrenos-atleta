/**
 * LA TIRA DE LAS PRÓXIMAS HORAS de la vista «El tiempo» — la fila horizontal
 * que se desliza, como en las apps del tiempo (encargo 6, 2-nov-2026; sustituye
 * a la tabla hora a hora del móvil y a la gráfica del iPad). La pinta
 * `components/meteo/tira-de-horas.tsx`.
 *
 *   · HOY: de la hora en curso («Ahora») a las 24 horas siguientes, aunque
 *     crucen la medianoche (por eso recibe también las franjas del día
 *     siguiente). OTRO DÍA: 24 horas desde la primera hora útil
 *     (`REGLA_SECO_POR_DEFECTO.desdeHora`, las 6): la madrugada no se
 *     entrena, y así la tira empieza donde empieza el día del atleta.
 *   · Cada hora: la hora (a medianoche, el día: «Mar»), el icono, la
 *     temperatura y el % de lluvia SOLO si la franja no es seca (`esSeca`, la
 *     misma regla de la tira de la sesión y de la comparativa). Una franja que
 *     la regla da por seca no lleva icono de precipitación (cuenta como nubes,
 *     como en `resumen-del-dia.ts`): el icono y el % dicen lo mismo.
 *   · El amanecer y el atardecer, INSERTADOS entre las horas en su sitio.
 *   · Las horas de la mejor hora de alguna sesión, marcadas.
 *
 * PURO, con su test al lado. No sabe del proveedor (`FranjaHoraria`, `LuzDelDia`).
 */
import { horaEnMadrid, type LuzDelDia } from "./luz-del-dia";
import type { MejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";
import { ICONO_DICHO } from "./resumen-del-dia";
import { iconoDe, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import { esSeca, REGLA_SECO_POR_DEFECTO } from "./ventanas-secas";

/** Cuántas horas enseña la tira de hoy, desde la hora en curso. */
export const HORAS_DE_LA_TIRA = 24;

const HORA_MS = 3_600_000;
const PRECIPITACION: ReadonlySet<IconoDelTiempo> = new Set(["llovizna", "lluvia", "nieve", "tormenta"]);

export type ElementoDeLaTira =
  | {
      tipo: "hora";
      clave: string;
      /** «Ahora» · «14» · «Mar» (a medianoche). */
      etiqueta: string;
      icono: IconoDelTiempo | null;
      temperaturaC: number;
      /** Solo si la franja no es seca. */
      probLluviaPct: number | null;
      llueve: boolean;
      /** Cae en la mejor hora de alguna sesión (la primera que la cubra): buena o la menos mala. */
      mejor: MejorHora["estado"] | null;
      /** El nombre accesible entero. */
      nombre: string;
    }
  | {
      tipo: "luz";
      clave: string;
      que: "amanecer" | "atardecer";
      /** «7:44». */
      hora: string;
      nombre: string;
    };

const diaCorto = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "Europe/Madrid" });
const diaLargo = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "Europe/Madrid" });
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** El icono de una franja con la regla de lo seco: si es seca, nada de lluvia en el dibujo. */
export function iconoDeLaFranja(f: FranjaHoraria): IconoDelTiempo | null {
  const i = iconoDe(f.codigoTiempo, f.deDia);
  return i && PRECIPITACION.has(i) && esSeca(f) === true ? "nubes" : i;
}

export function tiraDeHoras(opciones: {
  /** Las franjas del día y, si lo hay, las del siguiente (la tira cruza la medianoche). */
  franjas: readonly FranjaHoraria[];
  luces: readonly (LuzDelDia | null)[];
  /** Solo si el día es hoy. */
  ahoraIso: string | null;
  mejores?: readonly MejorHora[];
}): ElementoDeLaTira[] {
  const { franjas, ahoraIso } = opciones;
  let i: number;
  if (ahoraIso) {
    const t = Date.parse(ahoraIso);
    i = franjas.findIndex((f) => t >= Date.parse(f.inicioUtc) && t < Date.parse(f.inicioUtc) + HORA_MS);
  } else {
    i = franjas.findIndex((f) => f.horaLocal >= REGLA_SECO_POR_DEFECTO.desdeHora);
  }
  const elegidas = i < 0 ? [] : franjas.slice(i, i + HORAS_DE_LA_TIRA);
  if (elegidas.length === 0) return [];

  const bandas = (opciones.mejores ?? [])
    .filter((m) => m.desdeUtc && m.hastaUtc)
    .map((m) => ({ desde: Date.parse(m.desdeUtc!), hasta: Date.parse(m.hastaUtc!), estado: m.estado }));
  const marcas = opciones.luces
    .flatMap((l) =>
      l
        ? [
            { que: "amanecer" as const, t: Date.parse(l.amanecerUtc), iso: l.amanecerUtc },
            { que: "atardecer" as const, t: Date.parse(l.atardecerUtc), iso: l.atardecerUtc },
          ]
        : [],
    )
    .sort((a, b) => a.t - b.t);

  const elementos: ElementoDeLaTira[] = [];
  elegidas.forEach((f, k) => {
    const ini = Date.parse(f.inicioUtc);
    const ahora = k === 0 && ahoraIso != null;
    const medianoche = f.horaLocal === 0 && k > 0;
    const icono = iconoDeLaFranja(f);
    const seca = esSeca(f);
    const llueve = seca === false;
    const prob = llueve && f.probLluviaPct != null ? Math.round(f.probLluviaPct) : null;
    const etiqueta = ahora
      ? "Ahora"
      : medianoche
        ? mayuscula(diaCorto.format(new Date(ini)).replace(".", ""))
        : String(f.horaLocal).padStart(2, "0");
    const cuando = ahora ? "Ahora" : medianoche ? `${mayuscula(diaLargo.format(new Date(ini)))}, 0:00` : `${f.horaLocal}:00`;
    const partes = [
      cuando,
      icono ? ICONO_DICHO[icono] : null,
      `${Math.round(f.temperaturaC)} grados`,
      prob != null ? `lluvia ${prob} %` : null,
    ].filter(Boolean);
    elementos.push({
      tipo: "hora",
      clave: f.inicioUtc,
      etiqueta,
      icono,
      temperaturaC: f.temperaturaC,
      probLluviaPct: prob,
      llueve,
      mejor: bandas.find((b) => ini >= b.desde && ini < b.hasta)?.estado ?? null,
      nombre: partes.join(", "),
    });
    // El amanecer o el atardecer que cae dentro de esta hora (en la de «Ahora», solo si aún no ha pasado).
    const desde = ahora ? Date.parse(ahoraIso!) : ini;
    for (const m of marcas) {
      if (m.t >= desde && m.t < ini + HORA_MS) {
        const hora = horaEnMadrid(m.iso);
        elementos.push({
          tipo: "luz",
          clave: `${m.que}-${m.iso}`,
          que: m.que,
          hora,
          nombre: `${m.que === "amanecer" ? "Amanece" : "Anochece"} a las ${hora}`,
        });
      }
    }
  });
  return elementos;
}
