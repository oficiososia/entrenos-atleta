import "server-only";

import { esSesionContinua, ritmoObjetivoDeSesion } from "@/components/hoy/ajuste-calor";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

import { DIAS_DE_PREVISION, enMadrid } from "./prevision-del-dia";
import { posicionDelDispositivo, posicionParaLaVista, type PosicionDelTiempo } from "./posicion-del-tiempo";
import { llevaTiempo } from "./sesion-al-aire-libre";
import { hayHueco } from "./sitios";
import { leerMisSitios } from "./sitios-queries";
import { leerElTiempoCompleto } from "./tiempo-del-dia";
import { vistaDelDia, type DiaDeLaVista } from "./vista-del-dia";

/**
 * LA VISTA «EL TIEMPO» ENTERA DE UN SITIO — lo que pinta `/tiempo/[fecha]`
 * (`app/(app)/tiempo/[fecha]/page.tsx`, al abrir) y lo que devuelve la action
 * `abrirSitio` (`components/meteo/sitios-actions.ts`, al cambiar de sitio sin
 * salir de la pantalla): el sitio que se ve, la fila de sitios y los SIETE días
 * ya masticados (`vista-del-dia.ts`). El día elegido no entra aquí: cambiar de
 * día es cosa del cliente, con lo que ya tiene.
 *
 * De dónde es: `posicionParaLaVista` (el `?sitio=` guardado, el buscado, o el
 * de siempre). UNA petición de 7 días a Open-Meteo (`leerElTiempoCompleto`).
 * Las sesiones pendientes al aire libre de esos días, para resaltar los días,
 * la mejor hora y el consejo de ritmo de la carrera (con el ritmo objetivo y
 * los tramos que lee el ajuste de «Hoy», `components/hoy/ajuste-calor.ts`); si
 * su lectura falla, `[]` (la loguea quien la hace).
 *
 * Coordenadas al cliente, solo las del sitio que se está viendo (a 2
 * decimales; las necesitan «Guardar» del buscado y «Deshacer» al quitar uno
 * guardado): nunca a la URL. Las de «Donde estás», nunca.
 */

export interface SitioDeLaVista {
  id: string;
  nombre: string;
  principal: boolean;
}

export interface CabeceraDeLaVista {
  /** El sitio que se está viendo. */
  viendo: {
    origen: PosicionDelTiempo["origen"];
    id: string | null;
    nombre: string;
    /** Del sitio guardado o buscado que se ve (guardar, deshacer al quitar), a 2 decimales; `null` con «Donde estás». */
    punto: { lat: number; lon: number } | null;
  };
  /** «En Alcobendas» · «Donde estás» (el pie). */
  textoDelSitio: string;
  sitios: SitioDeLaVista[];
  /** «Usar mi ubicación» activo: «Donde estás» va en la fila. */
  dispositivo: boolean;
  hayHueco: boolean;
}

export type VistaCompletaDelTiempo =
  | { estado: "sin-sitios" }
  | ({ estado: "error" } & CabeceraDeLaVista)
  | ({ estado: "ok"; hoy: string; dias: DiaDeLaVista[] } & CabeceraDeLaVista);

export async function leerLaVistaDelTiempo(
  sitio: string | null,
  buscado?: { nombre: string; lat: number; lon: number },
): Promise<VistaCompletaDelTiempo> {
  const [p, { sitios }, dispositivo] = await Promise.all([
    posicionParaLaVista(sitio, buscado),
    leerMisSitios(),
    posicionDelDispositivo(),
  ]);
  if (!p) return { estado: "sin-sitios" };
  const cabecera: CabeceraDeLaVista = {
    viendo: { origen: p.origen, id: p.id, nombre: p.nombre, punto: p.origen === "dispositivo" ? null : { lat: p.lat, lon: p.lon } },
    textoDelSitio: p.sitio,
    sitios: sitios.map((s) => ({ id: s.id, nombre: s.nombre, principal: s.principal })),
    dispositivo: dispositivo != null,
    hayHueco: hayHueco(sitios),
  };

  const ahora = new Date();
  const hoy = enMadrid(ahora).fecha;
  const [c, asignadas] = await Promise.all([
    leerElTiempoCompleto({ lat: p.lat, lon: p.lon, ahora }),
    fetchMyAssignments({ from: hoy, to: sumarDias(hoy, DIAS_DE_PREVISION - 1) }),
  ]);
  if (c.estado === "error") return { estado: "error", ...cabecera };

  const alAireLibre = asignadas.filter((s) => s.status === "planned" && llevaTiempo(s));
  const dias = c.completos.flatMap((d, i) => {
    const resumen = c.dias.find((r) => r.fecha === d.fecha);
    if (!resumen) return [];
    return [
      vistaDelDia({
        ...d,
        hoy: c.hoy,
        resumen,
        siguiente: c.completos[i + 1] ?? null,
        sesiones: alAireLibre
          .filter((s) => s.scheduled_date === d.fecha)
          .map((s) => ({
            titulo: tituloConTipo(s.title, s.tipo),
            duracionS: s.planned?.duration_s ?? null,
            esCarrera: s.discipline_code === "carrera",
            // El consejo de ritmo (`consejo-de-ritmo.ts`), con lo mismo que lee el ajuste de «Hoy».
            ritmoObjetivoSKm: s.discipline_code === "carrera" ? ritmoObjetivoDeSesion(s.planned) : null,
            esContinua: esSesionContinua(s.structure),
          })),
      }),
    ];
  });
  return { estado: "ok", hoy: c.hoy, dias, ...cabecera };
}
