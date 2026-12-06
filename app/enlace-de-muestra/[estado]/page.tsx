import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PaginaDelEnlacePersonal } from "@/components/preparacion-carrera/pagina-del-enlace-personal";
import { formularioDeMuestra } from "@/lib/preparacion-carrera/formulario-de-muestra";
import { entradaDeLosMapasDeLaFila, leerMapasDelInforme } from "@/lib/preparacion-carrera/mapa/mapa-base-queries";
import { metadatosDeIa } from "@/lib/preparacion-carrera/marca-de-ia";
import { ESTADOS, peticionDeMuestra } from "@/lib/preparacion-carrera/peticion-de-muestra";
import { createClient } from "@/lib/supabase/server";

/** Bloquea a propósito, como la de verdad. */
export const instant = false;

/**
 * `/enlace-de-muestra/<pendiente|nuevo|rechazado|listo|listo-con-ritmo|preparando|nuevo-preparando|sin-revisar>` — EL ENLACE PERSONAL DE
 * MUESTRA, para mirarlo en local sin la base ni una ficha de verdad: la misma
 * página que `/preparar/mis-datos/<ficha>` (`PaginaDelEnlacePersonal`) con una
 * petición inventada; «listo» pinta la fila de las pruebas del informe
 * (`fila-de-muestra.json`, todo visible); «listo-con-ritmo», la misma con
 * plan de ritmo, pasos y tomas (`muestra-con-ritmo.ts`); «listo-con-hotel», además, «mi
 * hotel» con su camino a pie (la fila «Salir del hotel» de «Mañana»). Las acciones de «Tus
 * datos» no hacen nada. Solo con `PREPARAR_DE_MUESTRA=1` y nunca en la
 * producción de Vercel (`formularioDeMuestra`); si no, 404.
 * «preparando» con `?listo-en=<ms>` (adonde lleva `/formulario-de-muestra/<clave>?flujo=1&auto=1`):
 * pasada esa hora, «listo»; la recarga sola de la página lo trae en su sitio.
 * (55) «en-espera»: la entrega con retraso, «Tu plan estará listo hacia las
 * HH:MM» (dentro de 2 h) con los recordatorios y el aviso por correo pedido.
 * Los mapas, los de la carrera de la fila en el catálogo (solo lectura, como el enlace de verdad):
 * sin base a mano, ninguno. `?mapa=<clave>:<edicion>` pinta los de otra carrera del catálogo (la
 * del maratón aún no tiene línea: `?mapa=media-sevilla:2026`), con los puestos a escala de su distancia.
 */

const METADATOS: Metadata = { title: "Tu plan de carrera (muestra)", robots: { index: false, follow: false } };

type Params = { params: Promise<{ estado: string }>; searchParams: Promise<{ "listo-en"?: string | string[]; mapa?: string | string[] }> };

/** El estado pedido (y si «preparando» ya pasó su hora): `null`, 404. */
async function estadoDeLaMuestra({ params, searchParams }: Params) {
  const { estado } = await params;
  if (!(ESTADOS as readonly string[]).includes(estado)) return null;
  const e = estado as (typeof ESTADOS)[number];
  const listoEn = Number((await searchParams)["listo-en"]);
  const yaListo = (e === "preparando" || e === "nuevo-preparando") && yaHaPasado(listoEn);
  return { e, yaListo };
}

/** La marca de la IA, como en el enlace de verdad (`metadatosDeIa`). */
export async function generateMetadata(props: Params): Promise<Metadata> {
  await connection();
  const m = formularioDeMuestra() ? await estadoDeLaMuestra(props) : null;
  const t = m ? peticionDeMuestra(m.yaListo ? "listo" : m.e) : null;
  const ia = t?.estado === "listo" && t.informe ? metadatosDeIa(t.informe.secciones) : null;
  return ia ? { ...METADATOS, other: ia } : METADATOS;
}

/** Las acciones de «Tus datos» de la muestra: no hacen nada (sin parámetros; `bind` les pasa la ficha y la ignoran). */
async function nada(): Promise<void> {
  "use server";
}

/** Los mapas de la fila de muestra o, con `?mapa=<clave>:<edicion>`, los de esa carrera del catálogo. */
async function mapasDeLaMuestra(informe: Parameters<typeof entradaDeLosMapasDeLaFila>[0], mapa: string | string[] | undefined) {
  const o = entradaDeLosMapasDeLaFila(informe);
  if (!o) return null;
  const [clave, edicion] = (typeof mapa === "string" ? mapa : "").split(":");
  if (!clave || !Number(edicion)) return leerMapasDelInforme(await createClient(), o);
  const cliente = await createClient();
  const otra = { ...o, clave, edicion: Number(edicion), recorrido: null, logistica: null };
  // Su distancia, la de su línea: un primer pintado sin puestos.
  const km = (await leerMapasDelInforme(cliente, { ...otra, avituallamientos: null })).find((m) => m.clave === "carrera")?.geo?.distancia_km ?? null;
  const avituallamientos = (o.avituallamientos ?? []).map((a) => {
    const f = km && a.distancia_km ? km / a.distancia_km : 1;
    return { ...a, distancia_km: km ?? a.distancia_km, puestos: a.puestos.map((q) => ({ ...q, km: Math.round(q.km * f * 10) / 10 })) };
  });
  return leerMapasDelInforme(cliente, { ...otra, avituallamientos });
}

/** ¿Ya es (o pasó) la hora `ms`? Fuera del componente: la hora no es parte del pintado. */
const yaHaPasado = (ms: number, ahora: number = Date.now()) => Number.isFinite(ms) && ahora >= ms;

export default async function EnlaceDeMuestraPage(props: Params) {
  await connection();
  const config = formularioDeMuestra();
  if (!config) notFound();
  const m = await estadoDeLaMuestra(props);
  if (!m) notFound();
  const { e, yaListo } = m;
  const t = peticionDeMuestra(yaListo ? "listo" : e);
  const mapas = t.estado === "listo" && t.informe?.cifras?.plan ? await mapasDeLaMuestra(t.informe, (await props.searchParams).mapa) : null;
  return (
    <PaginaDelEnlacePersonal
      t={t}
      ficha="muestra"
      enlace="http://localhost/preparar/mis-datos/muestra"
      entrenador={config.responsable}
      contacto={config.contacto}
      borrar={false}
      nuevo={e === "nuevo" || e === "nuevo-preparando" || e === "en-espera"}
      mapas={mapas}
      acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }}
      imagenesDelDia={`/enlace-de-muestra/${yaListo ? "listo" : e}/dia.png`}
    />
  );
}
