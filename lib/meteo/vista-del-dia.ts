/**
 * UN DÍA DE LA VISTA «EL TIEMPO», YA MASTICADO — todo lo que la pantalla
 * (`components/meteo/vista-del-tiempo.tsx`) enseña de un día: el título, la
 * línea de las horas secas, la cabecera (ahora o la máxima, máxima y mínima,
 * lluvia, viento, amanecer y atardecer), la mejor hora de cada sesión, las
 * horas (`graficaDelDia`: la tabla del móvil y la gráfica del iPad salen de lo
 * mismo) y el calor para correr.
 *
 * Las horas que se enseñan son las HORAS ÚTILES (`franjasUtiles`, la regla de
 * `ventanas-secas.ts`: de 6 a 22, la última franja «de 21 a 22»; hoy, las que
 * quedan): las mismas que la línea de las horas secas, la mejor hora y la
 * comparativa. La máxima y la mínima del día siguen siendo de las 24 horas
 * (`resumen-del-dia.ts`).
 *
 * Los siete días se mastican de una vez en el servidor
 * (`vista-del-tiempo.ts`), de la MISMA petición de 7 días: cambiar de día en la
 * pantalla es elegir otro de la lista, sin volver al servidor.
 *
 * PURO, con su test al lado.
 */
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";

import { calorDelDia, type CalorDelDia } from "./calor-del-dia";
import { graficaDelDia, type GraficaDelDia } from "./grafica-del-dia";
import { horaEnMadrid, type LuzDelDia } from "./luz-del-dia";
import { mejorHora, type MejorHora, type SesionParaMejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";
import { franjaDeAhora, type ResumenDelDia } from "./resumen-del-dia";
import { iconoDe, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import { franjasUtiles, textoDeLaLectura, ventanasSecas } from "./ventanas-secas";

/** Lunes = 0, como el resto de la app. */
const INICIAL = ["L", "M", "X", "J", "V", "S", "D"] as const;
const NOMBRE = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

/** «L 2» y «Lunes 2» de una fecha `YYYY-MM-DD` (las fichas de los días). */
export function etiquetasDelDia(fecha: string): { i: number; corta: string; larga: string } {
  const i = (new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7;
  const n = Number(fecha.slice(8, 10));
  return { i, corta: `${INICIAL[i]} ${n}`, larga: `${NOMBRE[i]} ${n}` };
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
  /** «7:44» y «18:11». */
  luz: { amanecer: string; atardecer: string } | null;
  /** Las horas del día; `null` si no hay franjas. */
  grafica: GraficaDelDia | null;
  /** Una por sesión pendiente al aire libre de ese día. */
  mejores: MejorHora[];
  /** Solo si alguna hora útil pasa el umbral del aviso de calor. */
  calor: CalorDelDia | null;
}

export function vistaDelDia(opciones: {
  fecha: string;
  hoy: string;
  franjas: readonly FranjaHoraria[];
  luz: LuzDelDia | null;
  ahoraIso: string | null;
  resumen: ResumenDelDia;
  sesiones: readonly SesionParaMejorHora[];
}): DiaDeLaVista {
  const { fecha, hoy, franjas, luz, ahoraIso } = opciones;
  const mejores = opciones.sesiones.map((s) => mejorHora(franjas, luz, ahoraIso, s));
  const enCurso = ahoraIso ? franjaDeAhora(franjas, ahoraIso) : null;
  return {
    fecha,
    titulo: fecha === hoy ? `Hoy, ${tituloDelDia(fecha, hoy).toLowerCase()}` : tituloDelDia(fecha, hoy),
    lectura: textoDeLaLectura(ventanasSecas(franjas, ahoraIso)),
    resumen: opciones.resumen,
    ahora: enCurso ? { temperaturaC: enCurso.temperaturaC, icono: iconoDe(enCurso.codigoTiempo, enCurso.deDia) } : null,
    luz: luz ? { amanecer: horaEnMadrid(luz.amanecerUtc), atardecer: horaEnMadrid(luz.atardecerUtc) } : null,
    grafica: graficaDelDia(franjasUtiles(franjas, ahoraIso), luz, ahoraIso, mejores),
    mejores,
    calor: calorDelDia(franjas, ahoraIso),
  };
}
