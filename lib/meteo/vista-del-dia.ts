/**
 * UN DÍA DE LA VISTA «EL TIEMPO», YA MASTICADO — todo lo que la pantalla
 * (`components/meteo/vista-del-tiempo.tsx`, con el estilo de app del tiempo del
 * encargo 6, 2-nov-2026) enseña de un día: el título; la cabecera (ahora o la
 * máxima, el cielo en palabras, máxima y mínima); el cielo del fondo
 * (`cielo.ts`); las sesiones al aire libre con su mejor hora y, en carrera, el
 * consejo de ritmo en cristiano (`consejo-de-ritmo.ts`); la tira de las
 * próximas horas (`tira-de-horas.ts`); y las fichas de detalle: viento,
 * lluvia (los mm y la línea de las horas secas), sol y calor (solo si lo hay).
 *
 * Las horas útiles (`franjasUtiles`, la regla de `ventanas-secas.ts`: de 6 a
 * 22; hoy, las que quedan) mandan en la línea de lo seco, la mejor hora y el
 * viento del día; la máxima y la mínima siguen siendo de las 24 horas
 * (`resumen-del-dia.ts`), y la tira enseña 24 horas (hoy, desde la hora en
 * curso; otro día, desde las 6) aunque crucen la medianoche: por eso recibe el
 * día `siguiente`.
 *
 * Los siete días se mastican de una vez en el servidor
 * (`vista-del-tiempo.ts`), de la MISMA petición de 7 días: cambiar de día en la
 * pantalla es elegir otro de la lista, sin volver al servidor.
 *
 * PURO, con su test al lado.
 */
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";

import { calorDelDia, type CalorDelDia } from "./calor-del-dia";
import { cardinalDe } from "./cardinal";
import { cieloDe, momentoDelDia, type Cielo } from "./cielo";
import { consejoDeRitmo, type SesionParaConsejo } from "./consejo-de-ritmo";
import { horaEnMadrid, type LuzDelDia } from "./luz-del-dia";
import { mejorHora, type MejorHora, type SesionParaMejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";
import { franjaDeAhora, ICONO_DICHO, type ResumenDelDia } from "./resumen-del-dia";
import { iconoDe, palabrasDelCodigo, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import { iconoDeLaFranja, tiraDeHoras, type ElementoDeLaTira } from "./tira-de-horas";
import { esSeca, franjasUtiles, textoDeLaLectura, ventanasSecas } from "./ventanas-secas";

/** Lunes = 0, como el resto de la app. */
const INICIAL = ["L", "M", "X", "J", "V", "S", "D"] as const;
const NOMBRE = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

/** «L 2» y «Lunes 2» de una fecha `YYYY-MM-DD` (las fichas de los días). */
export function etiquetasDelDia(fecha: string): { i: number; corta: string; larga: string } {
  const i = (new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7;
  const n = Number(fecha.slice(8, 10));
  return { i, corta: `${INICIAL[i]} ${n}`, larga: `${NOMBRE[i]} ${n}` };
}

export interface SesionDelDia {
  titulo: string;
  mejor: MejorHora;
  /** Solo en carrera y si la temperatura de esas horas pide ir más lento. */
  consejo: string | null;
}

export interface DiaDeLaVista {
  fecha: string;
  /** «Hoy, domingo 1 de noviembre» · «Martes 3 de noviembre». */
  titulo: string;
  /** «Seco el resto del día» · «Lluvia de 14 a 17»: la línea de `ventanas-secas.ts`. */
  lectura: string;
  /** El mismo resumen de la ficha del día. */
  resumen: ResumenDelDia;
  /** Hoy: la temperatura y el cielo de la hora en curso. */
  ahora: { temperaturaC: number; icono: IconoDelTiempo | null } | null;
  /** El cielo en palabras: el de ahora («Lluvia débil») o, otro día, el del día («Lluvia»). */
  estado: string | null;
  /** El fondo de la pantalla. */
  cielo: Cielo;
  /** «7:44» y «18:11»; `sol`, hoy y de día, cuánto lleva recorrido (0-1). */
  luz: { amanecer: string; atardecer: string; sol: number | null } | null;
  tira: ElementoDeLaTira[];
  /** Una por sesión pendiente al aire libre de ese día. */
  sesiones: SesionDelDia[];
  /** Hoy, el de ahora; otro día, el de la hora útil más ventosa. */
  viento: { kmh: number; rachaKmh: number | null; dirGrados: number; cardinal: string; deAhora: boolean } | null;
  /** Los mm de las horas útiles que no son secas (hoy, las que quedan): lo mismo que dice `lectura`. */
  lluviaMm: number;
  /** Solo si alguna hora útil pasa el umbral del aviso de calor. */
  calor: CalorDelDia | null;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function vistaDelDia(opciones: {
  fecha: string;
  hoy: string;
  franjas: readonly FranjaHoraria[];
  luz: LuzDelDia | null;
  ahoraIso: string | null;
  resumen: ResumenDelDia;
  sesiones: readonly (SesionParaMejorHora & Partial<SesionParaConsejo>)[];
  /** El día siguiente, para que la tira de hoy llegue a 24 horas. */
  siguiente?: { franjas: readonly FranjaHoraria[]; luz: LuzDelDia | null } | null;
}): DiaDeLaVista {
  const { fecha, hoy, franjas, luz, ahoraIso } = opciones;
  const esHoy = fecha === hoy;
  const sesiones = opciones.sesiones.map((s): SesionDelDia => {
    const mejor = mejorHora(franjas, luz, ahoraIso, s);
    const consejo = consejoDeRitmo(
      franjas,
      mejor,
      { esCarrera: s.esCarrera, ritmoObjetivoSKm: s.ritmoObjetivoSKm ?? null, esContinua: s.esContinua ?? false },
      esHoy,
    );
    return { titulo: s.titulo, mejor, consejo };
  });
  const mejores = sesiones.map((s) => s.mejor);
  const enCurso = ahoraIso ? franjaDeAhora(franjas, ahoraIso) : null;
  const iconoAhora = enCurso ? iconoDeLaFranja(enCurso) : null;
  const r = opciones.resumen;

  // El estado en palabras: el de la hora en curso; si la regla la da por seca, sin lluvia en las palabras.
  let estado: string | null = null;
  if (enCurso) {
    const secaSinLluvia = iconoAhora !== iconoDe(enCurso.codigoTiempo, enCurso.deDia);
    estado = secaSinLluvia ? capital(ICONO_DICHO.nubes) : palabrasDelCodigo(enCurso.codigoTiempo);
  } else if (r.icono) {
    estado = capital(ICONO_DICHO[r.icono]);
  }

  const t = ahoraIso ? Date.parse(ahoraIso) : null;
  let sol: number | null = null;
  if (luz && t != null) {
    const am = Date.parse(luz.amanecerUtc);
    const at = Date.parse(luz.atardecerUtc);
    if (t >= am && t <= at) sol = (t - am) / (at - am);
  }

  const utiles = franjasUtiles(franjas, ahoraIso);
  let viento: DiaDeLaVista["viento"] = null;
  const deViento = enCurso ?? utiles.reduce<FranjaHoraria | null>((a, f) => (a == null || f.vientoKmh > a.vientoKmh ? f : a), null);
  if (deViento) {
    const rachas = (enCurso ? [enCurso] : utiles).map((f) => f.rachaKmh).filter((x): x is number => x != null);
    viento = {
      kmh: deViento.vientoKmh,
      rachaKmh: rachas.length > 0 ? Math.max(...rachas) : null,
      dirGrados: deViento.vientoDirGrados,
      cardinal: cardinalDe(deViento.vientoDirGrados),
      deAhora: enCurso != null,
    };
  }

  const lluviaMm = utiles.reduce((s, f) => s + (esSeca(f) === false ? (f.lluviaMm ?? 0) : 0), 0);

  return {
    fecha,
    titulo: esHoy ? `Hoy, ${tituloDelDia(fecha, hoy).toLowerCase()}` : tituloDelDia(fecha, hoy),
    lectura: textoDeLaLectura(ventanasSecas(franjas, ahoraIso)),
    resumen: r,
    ahora: enCurso ? { temperaturaC: enCurso.temperaturaC, icono: iconoAhora } : null,
    estado,
    cielo: cieloDe(enCurso ? iconoAhora : r.icono, momentoDelDia(ahoraIso, luz, enCurso?.deDia ?? null)),
    luz: luz ? { amanecer: horaEnMadrid(luz.amanecerUtc), atardecer: horaEnMadrid(luz.atardecerUtc), sol } : null,
    tira: tiraDeHoras({
      franjas: opciones.siguiente ? [...franjas, ...opciones.siguiente.franjas] : franjas,
      luces: opciones.siguiente ? [luz, opciones.siguiente.luz] : [luz],
      ahoraIso,
      mejores,
    }),
    sesiones,
    viento,
    lluviaMm,
    calor: calorDelDia(franjas, ahoraIso),
  };
}
