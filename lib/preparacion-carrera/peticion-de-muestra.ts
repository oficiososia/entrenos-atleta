/**
 * LA PETICIÓN DE MUESTRA del enlace personal (`/enlace-de-muestra/<estado>` y sus imágenes del
 * día, `dia.png`; solo con `PREPARAR_DE_MUESTRA=1`): una petición inventada con la fila de las
 * pruebas del informe. Sacada de la página (4-dic) para que la ruta de las imágenes pinte LA
 * MISMA. Nada de esto es de una persona.
 */
import FILA from "@/components/preparacion-carrera/informe-impreso.fila-con-ocultas.json";

import type { InformeDeCarrera, SeccionDelInforme } from "./modelo";
import { conHotelDeMuestra, conPlanDeRitmo } from "./muestra-con-ritmo";
import type { LoQueTenemos } from "./pagina-publica";

/** (52) «preparando» y «nuevo-preparando»: se genera solo; «sin-revisar»: entregado por el sistema, sin revisar. */
export const ESTADOS = ["pendiente", "nuevo", "rechazado", "listo", "listo-con-ritmo", "listo-con-hotel", "preparando", "nuevo-preparando", "sin-revisar", "en-espera"] as const;

export const esEstadoDeMuestra = (x: string): x is (typeof ESTADOS)[number] => (ESTADOS as readonly string[]).includes(x);

export function peticionDeMuestra(estado: (typeof ESTADOS)[number]): LoQueTenemos {
  const fila =
    estado === "listo-con-hotel"
      ? conHotelDeMuestra(conPlanDeRitmo(FILA as unknown as InformeDeCarrera))
      : estado === "listo-con-ritmo"
        ? conPlanDeRitmo(FILA as unknown as InformeDeCarrera)
        : (FILA as unknown as InformeDeCarrera);
  const listo = estado === "listo" || estado === "listo-con-ritmo" || estado === "listo-con-hotel" || estado === "sin-revisar";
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

