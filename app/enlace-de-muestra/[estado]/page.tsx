import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import FILA from "@/components/preparacion-carrera/informe-impreso.fila-con-ocultas.json";
import { PaginaDelEnlacePersonal } from "@/components/preparacion-carrera/pagina-del-enlace-personal";
import { formularioDeMuestra } from "@/lib/preparacion-carrera/formulario-de-muestra";
import { conPlanDeRitmo } from "@/lib/preparacion-carrera/muestra-con-ritmo";
import type { InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import type { LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";

/** Bloquea a propósito, como la de verdad. */
export const instant = false;

/**
 * `/enlace-de-muestra/<pendiente|nuevo|rechazado|listo|listo-con-ritmo|preparando|nuevo-preparando|sin-revisar>` — EL ENLACE PERSONAL DE
 * MUESTRA, para mirarlo en local sin la base ni una ficha de verdad: la misma
 * página que `/preparar/mis-datos/<ficha>` (`PaginaDelEnlacePersonal`) con una
 * petición inventada; «listo» pinta la fila de las pruebas del informe
 * (`informe-impreso.fila-con-ocultas.json`, todo visible); «listo-con-ritmo», la misma con
 * plan de ritmo, pasos y tomas (`muestra-con-ritmo.ts`). Las acciones de «Tus
 * datos» no hacen nada. Solo con `PREPARAR_DE_MUESTRA=1` y nunca en la
 * producción de Vercel (`formularioDeMuestra`); si no, 404.
 * «preparando» con `?listo-en=<ms>` (adonde lleva `/formulario-de-muestra/<clave>?flujo=1&auto=1`):
 * pasada esa hora, «listo»; la recarga sola de la página lo trae en su sitio.
 * (55) «en-espera»: la entrega con retraso, «Tu plan estará listo hacia las
 * HH:MM» (dentro de 2 h) con los recordatorios y el aviso por correo pedido.
 */

export const metadata: Metadata = { title: "Tu plan de carrera (muestra)", robots: { index: false, follow: false } };

/** (52) «preparando» y «nuevo-preparando»: se genera solo; «sin-revisar»: entregado por el sistema, sin revisar. */
const ESTADOS = ["pendiente", "nuevo", "rechazado", "listo", "listo-con-ritmo", "preparando", "nuevo-preparando", "sin-revisar", "en-espera"] as const;

/** Las acciones de «Tus datos» de la muestra: no hacen nada (sin parámetros; `bind` les pasa la ficha y la ignoran). */
async function nada(): Promise<void> {
  "use server";
}

/** ¿Ya es (o pasó) la hora `ms`? Fuera del componente: la hora no es parte del pintado. */
const yaHaPasado = (ms: number, ahora: number = Date.now()) => Number.isFinite(ms) && ahora >= ms;

function peticionDeMuestra(estado: (typeof ESTADOS)[number]): LoQueTenemos {
  const fila = estado === "listo-con-ritmo" ? conPlanDeRitmo(FILA as unknown as InformeDeCarrera) : (FILA as unknown as InformeDeCarrera);
  const listo = estado === "listo" || estado === "listo-con-ritmo" || estado === "sin-revisar";
  const informe = { ...fila, secciones: (fila.secciones as SeccionDelInforme[]).map((s) => ({ ...s, visible: true })), ...(estado === "sin-revisar" ? { sin_revisar: true } : {}) };
  return {
    peticionId: "muestra",
    email: null,
    avisoPorCorreo: false,
    tramoEdad: "18_o_mas",
    actualizarD7: true,
    respuestas: { objetivo: "mejorar", experiencia: "repite", hidratos_entreno_g_h: "30_a_60", tiempo_objetivo_min: 225 },
    fechaCarrera: "2026-12-06",
    pedidaAt: "2026-11-30T18:12:00Z",
    confirmadaAt: null,
    carrera: { clave: "maraton-valencia", nombre: "Valencia Trinidad Alfonso Maratón", edicion: 2026, ciudad: "Valencia" },
    casillas: [
      { tipo: "informe_carrera", version: "muestra", otorgado: true, texto: "", marcada_at: "2026-11-30T18:12:00Z", confirmada_at: null },
      { tipo: "comunicaciones_entrenador", version: "muestra", otorgado: false, texto: "", marcada_at: "2026-11-30T18:12:00Z", confirmada_at: null },
    ],
    listaComercial: false,
    informe: listo ? informe : null,
    estado: listo ? "listo" : estado === "rechazado" ? "rechazado" : "pendiente",
    rechazoMotivo: estado === "rechazado" ? "Esa semana no llego a preparártelo a tiempo." : null,
    preparando: estado === "preparando" || estado === "nuevo-preparando",
    // (55) Dentro de 2 h, en punto de 5 minutos (como la de verdad: la petición + el retraso).
    listoHacia: estado === "en-espera" ? new Date(Math.ceil((Date.now() + 120 * 60_000) / 300_000) * 300_000).toISOString() : null,
    avisoListo: estado === "en-espera" ? "ana.corredora@gmail.com" : null,
    entregadoAt: listo ? "2026-12-01T19:52:00Z" : null,
    crudo: {},
  };
}

export default async function EnlaceDeMuestraPage({ params, searchParams }: { params: Promise<{ estado: string }>; searchParams: Promise<{ "listo-en"?: string | string[] }> }) {
  await connection();
  const config = formularioDeMuestra();
  if (!config) notFound();
  const { estado } = await params;
  if (!(ESTADOS as readonly string[]).includes(estado)) notFound();
  const e = estado as (typeof ESTADOS)[number];
  const listoEn = Number((await searchParams)["listo-en"]);
  const yaListo = (e === "preparando" || e === "nuevo-preparando") && yaHaPasado(listoEn);
  return (
    <PaginaDelEnlacePersonal
      t={peticionDeMuestra(yaListo ? "listo" : e)}
      ficha="muestra"
      enlace="http://localhost/preparar/mis-datos/muestra"
      entrenador={config.responsable}
      contacto={config.contacto}
      borrar={false}
      nuevo={e === "nuevo" || e === "nuevo-preparando" || e === "en-espera"}
      mapas={null}
      acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }}
    />
  );
}
