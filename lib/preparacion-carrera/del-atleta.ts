/**
 * «PREPARAR CARRERA» PARA EL ATLETA DE NEXO, con su sesión:
 *   · `carrerasParaPreparar` — las de sus objetivos que su entrenador enlazó al
 *     catálogo (`carreras.catalogo_id`) y las del catálogo común de los
 *     próximos 11 meses;
 *   · `prepararMiInforme` — pide el informe (`informe_carrera_pedir`, su
 *     sesión) y lo genera al momento (`generar.ts`: reglas, prosa con IA si hay
 *     clave, `informe_carrera_guardar` con el secreto `preparar_carrera`);
 *   · `leerMiInforme` — uno suyo (la RLS solo deja los suyos).
 * SIN PESO (`USAR_PESO_DEL_ATLETA = false`) y sin nada de salud: de su ficha
 * solo sale si es mayor de edad el día de la carrera (para la cafeína, R11).
 *
 * Sin la migración 24 aplicada: `sinActivar`, nunca «no hay nada». Lo llaman
 * las pantallas y la acción de `app/(app)/preparar-carrera/`.
 */
import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";
import { todayIso } from "@/lib/athlete/agenda";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";

import { leerCatalogo, leerEntornoDeLaCarrera, leerEntradaDelCatalogo, type LecturaDelCatalogo } from "./catalogo-queries";
import { generarInforme } from "./generar";
import { pedirMiInforme, type ClienteDeMisInformes, type ResultadoDePedir } from "./mis-informes-queries";
import { COLUMNAS_INFORME, informeDeFila, TABLAS_PREPARAR, type EntradaDelCatalogo, type InformeDeCarrera, type RespuestasDelFormulario } from "./modelo";
import { costeDeLaProsa, redactorDeNexo } from "./redactar-con-ia";
import { secretoDePrepararCarrera } from "./solicitud-publica";
import { sumarDias } from "./reglas";

export interface ObjetivoParaPreparar {
  carreraId: string;
  catalogoId: string;
  nombre: string;
  fecha: string;
  prioridad: string;
}

export interface CarrerasParaPreparar {
  objetivos: ObjetivoParaPreparar[];
  catalogo: EntradaDelCatalogo[];
}

/** Meses del catálogo que se ofrecen (la D-7 cae siempre dentro del plazo: CHECKLIST A-08). */
export const MESES_DEL_CATALOGO = 11;

export async function carrerasParaPreparar(cliente: ClienteDeMisInformes, athleteId: string, hoy = todayIso()): Promise<LecturaDelCatalogo<CarrerasParaPreparar>> {
  const hasta = sumarDias(hoy, MESES_DEL_CATALOGO * 30);
  const catalogo = await leerCatalogo(cliente, { desde: hoy, hasta });
  if (!catalogo.ok) return catalogo;

  // Sus objetivos con ficha del catálogo. `catalogo_id` llega con la migración
  // 24: sin ella, la columna no existe y la lista sale vacía (no rompe nada).
  const objetivos: ObjetivoParaPreparar[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eventos = await fetchMyGoalEvents(cliente as any, athleteId);
  const futuras = (eventos ?? []).filter((e) => e.event_date >= hoy && e.carrera_id);
  if (futuras.length > 0) {
    try {
      const { data, error } = await cliente
        .from("carreras")
        .select("id, catalogo_id")
        .in("id", futuras.map((e) => e.carrera_id));
      if (error) {
        if (!esSinActivar(error) && error.code !== "42703") console.error("[preparacion.objetivos]", error.code, error.message);
      } else {
        const porCarrera = new Map(((data ?? []) as Array<{ id: string; catalogo_id: string | null }>).map((f) => [f.id, f.catalogo_id]));
        for (const e of futuras) {
          const catalogoId = porCarrera.get(e.carrera_id!);
          if (catalogoId) objetivos.push({ carreraId: e.carrera_id!, catalogoId, nombre: e.name, fecha: e.event_date, prioridad: e.priority });
        }
      }
    } catch (e) {
      console.error("[preparacion.objetivos]", e);
    }
  }
  return { ok: true, datos: { objetivos, catalogo: catalogo.datos } };
}

export async function leerMiInforme(cliente: ClienteDeMisInformes, informeId: string): Promise<LecturaDelCatalogo<InformeDeCarrera | null>> {
  try {
    const { data, error } = await cliente.from(TABLAS_PREPARAR.informes).select(COLUMNAS_INFORME).eq("id", informeId).maybeSingle();
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.mi_informe]", error.code, error.message);
      return { ok: false, sinActivar: esSinActivar(error) };
    }
    return { ok: true, datos: data ? informeDeFila(data as Record<string, unknown>) : null };
  } catch (e) {
    console.error("[preparacion.mi_informe]", e);
    return { ok: false, sinActivar: false };
  }
}

/** ¿Mayor de edad el día de la carrera? `null` si no hay fecha de nacimiento (el informe lo condiciona). */
export function esAdultoEn(birthdate: string | null, fecha: string | null): boolean | null {
  if (!birthdate || !/^\d{4}-\d{2}-\d{2}/.test(birthdate)) return null;
  const dia = fecha ?? todayIso();
  const [y, m, d] = birthdate.slice(0, 10).split("-").map(Number) as [number, number, number];
  const [Y, M, D] = dia.split("-").map(Number) as [number, number, number];
  const edad = Y - y - (M < m || (M === m && D < d) ? 1 : 0);
  return edad >= 18;
}

export type ResultadoDePreparar =
  | { ok: true; informeId: string; generado: boolean }
  | { ok: false; motivo: Exclude<ResultadoDePedir, { ok: true }>["motivo"] | "sin_carrera" };

/** Pide el informe y lo genera (si el servidor tiene el secreto; si no, queda pendiente). */
export async function prepararMiInforme(
  cliente: ClienteDeMisInformes,
  atleta: { id: string; birthdate: string | null },
  pedido: { catalogoId: string | null; carreraId: string | null; respuestas: RespuestasDelFormulario },
): Promise<ResultadoDePreparar> {
  const pedidoHecho = await pedirMiInforme(cliente, { athleteId: atleta.id, ...pedido });
  if (!pedidoHecho.ok) return pedidoHecho;
  const informeId = pedidoHecho.informeId;
  const fila = await leerMiInforme(cliente, informeId);
  if (!fila.ok || !fila.datos) return { ok: false, motivo: "error" };
  const informe = fila.datos;
  const secreto = secretoDePrepararCarrera();
  if (!secreto || !informe.catalogo_id) return { ok: true, informeId, generado: false };
  const [carrera, entorno] = await Promise.all([leerEntradaDelCatalogo(cliente, informe.catalogo_id), leerEntornoDeLaCarrera(cliente, informe.catalogo_id)]);
  const r = await generarInforme(
    {
      informeId,
      version: informe.version,
      carrera: carrera.ok ? carrera.datos : null,
      respuestas: informe.entradas.respuestas,
      adulto: esAdultoEn(atleta.birthdate, informe.fecha_carrera),
      hoy: todayIso(),
      prevision: null,
      regeneracion: false,
      // El entorno de OSM se lee al generar (y la D-7 lo vuelve a leer): `generar.ts`.
      entorno: entorno.ok ? entorno.datos : null,
    },
    { cliente, secreto, redactor: redactorDeNexo(), coste: costeDeLaProsa },
  );
  return { ok: true, informeId, generado: r.ok };
}
