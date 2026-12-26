import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/grupo/chat/actions", () => ({
  borrarMiMensaje: vi.fn(),
  cargarPaginaDelChat: vi.fn(),
  enviarAlChatDelGrupo: vi.fn(),
  guardarMisAvisosDelChat: vi.fn(),
  tiempoDeLaCita: vi.fn(),
}));
vi.mock("@/components/coach-chat/use-tabla-en-vivo", () => ({ useTablaEnVivo: () => undefined }));
vi.mock("@/lib/grupo-chat/foto-cliente", () => ({ subirFotoAlGrupo: vi.fn() }));

import { AnunciosDelEntrenador } from "@/components/grupo-social/anuncios-del-entrenador";
import { VistaDelChat } from "@/components/grupo-chat/vista-del-chat";
import type { AnuncioFijado, ContextoDelChat, MensajeDelChat } from "@/lib/grupo-chat/contrato";

/**
 * El chat del grupo en Nexo nunca enseña el usuario o el email del entrenador
 * (QA 12-nov: la cabecera decía «Entrenador: miguelbenito2003»): cabecera,
 * burbuja, cita y anuncio fijado pasan por `lib/athlete/nombre-del-entrenador.ts`.
 */

const contexto = (entrenadorNombre: string): ContextoDelChat => ({
  groupId: "g1",
  nombre: "Tritones",
  esEntrenador: false,
  athleteId: "a1",
  esMenor: false,
  silenciadoHasta: null,
  avisos: "todo",
  miembros: 8,
  entrenadorNombre,
});

const mensaje = (x: Partial<MensajeDelChat>): MensajeDelChat => ({
  id: "m1",
  groupId: "g1",
  tipo: "texto",
  autorAthleteId: null,
  autorNombre: null,
  autorEsEntrenador: false,
  esMio: false,
  cuerpo: "Mañana a las 7",
  sistemaClave: null,
  sistemaDatos: {},
  citaId: null,
  respuestaA: null,
  respuestaAutor: null,
  respuestaExtracto: null,
  adjuntoPath: null,
  adjuntoMime: null,
  fotoCaducada: false,
  fijadoEn: null,
  creadoEn: new Date().toISOString(),
  borradoEn: null,
  borradoPorEntrenador: false,
  ...x,
});

function pintar(entrenador: string): string {
  const anuncio: AnuncioFijado = { id: "f1", cuerpo: "Traed neopreno", adjuntoPath: null, fijadoEn: "2026-11-11T10:00:00Z", creadoEn: "2026-11-11T10:00:00Z", autorNombre: entrenador };
  return (
    renderToStaticMarkup(
      createElement(VistaDelChat, {
        ahora: new Date().toISOString(),
        contexto: contexto(entrenador),
        inicial: {
          mensajes: [
            mensaje({ id: "m1", autorNombre: entrenador, autorEsEntrenador: true }),
            mensaje({ id: "m2", autorNombre: "Ana G.", respuestaA: "m1", respuestaAutor: entrenador, respuestaExtracto: "Mañana a las 7" }),
          ],
          fotos: {},
        },
        citas: [],
        anuncios: [anuncio],
      }),
    ) + renderToStaticMarkup(createElement(AnunciosDelEntrenador, { anuncios: [anuncio], fotos: {} }))
  );
}

describe("el chat del grupo enseña al entrenador por su nombre, no por su usuario", () => {
  it.each(["miguelbenito2003", "ana@club.es"])("con %s no se ve en ningún sitio", (crudo) => {
    const html = pintar(crudo);
    expect(html).not.toContain(crudo);
    expect(html).toContain("8 miembros · con tu entrenador");
    expect(html).toContain("Tu entrenador");
  });

  it("con un nombre de persona, se ve ese nombre", () => {
    const html = pintar("Miguel Benito");
    expect(html).toContain("8 miembros · Entrenador: Miguel Benito");
    expect(html).not.toContain("con tu entrenador");
    expect(html).toContain("Ana G.");
  });
});
