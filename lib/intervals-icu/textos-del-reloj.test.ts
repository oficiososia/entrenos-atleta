import { describe, expect, it } from "vitest";

import { RECORRIDO, recorridoSegun } from "@/components/bienvenida/recorrido";
import { GUIA, guiaSegun } from "@/lib/ayuda/guia";
import { RELOJ_APAGADO } from "@/lib/intervals-icu/reloj-automatico";
import { DESCRIPCION_DE_LA_APP, TEXTOS_DEL_RELOJ, textosDelReloj } from "@/lib/intervals-icu/textos-del-reloj";
import { manifiesto } from "@/lib/pwa/manifiesto";

/** Todo el texto de un objeto, junto, para buscar promesas en él. */
function todo(o: unknown): string {
  return typeof o === "string" ? o : Array.isArray(o) ? o.map(todo).join(" ") : o && typeof o === "object" ? Object.values(o).map(todo).join(" ") : "";
}

/** Lo que no se puede decir mientras nada llegue solo al reloj. */
const PROMESAS = [/entrenos llegan/i, /llegan solos/i, /llegan al reloj/i, /vuelve aqu[ií]/i, /Conectar mi reloj/i, /Conecta tu reloj/i];

const ENCENDIDO = { automatico: true, conectable: true } as const;

describe("textos del reloj", () => {
  it("encendido: vuelven los de siempre", () => {
    expect(textosDelReloj(true)).toBe(TEXTOS_DEL_RELOJ.automatico);
    expect(TEXTOS_DEL_RELOJ.automatico.avisoDeHoy).toEqual({
      titulo: "Conecta tu reloj",
      texto: "Con intervals.icu tus entrenos llegan solos al reloj y lo que haces vuelve aquí.",
      resumen: "Tus entrenos llegan solos al reloj y lo hecho vuelve aquí.",
      accion: { href: "/integraciones", texto: "Conectar mi reloj" },
    });
  });

  it("apagado: ninguna promesa de sincronización automática", () => {
    const t = todo(textosDelReloj(false));
    for (const p of PROMESAS) expect(t).not.toMatch(p);
  });

  it("apagado: dice lo que sí funciona y que lo automático llegará pronto", () => {
    const t = textosDelReloj(false);
    expect(t.avisoDeHoy.texto).toMatch(/llegará pronto/);
    expect(t.avisoDeHoy.texto).toMatch(/descarga/i);
    expect(t.avisoDeHoy.texto).toMatch(/\.FIT/);
    expect(t.integraciones).toMatch(/llegará pronto/);
  });

  it("cada texto cambia al cambiar el interruptor", () => {
    const a = TEXTOS_DEL_RELOJ.automatico;
    const m = TEXTOS_DEL_RELOJ.aMano;
    expect(m.avisoDeHoy.texto).not.toBe(a.avisoDeHoy.texto);
    expect(m.tutorialHoy).not.toEqual(a.tutorialHoy);
    expect(m.tutorialAjustes).not.toEqual(a.tutorialAjustes);
    expect(m.integraciones).not.toBe(a.integraciones);
    expect(m.guia.puntos).not.toEqual(a.guia.puntos);
  });

  it("la descripción de la app no promete que llegue solo (vale en las dos posiciones)", () => {
    for (const p of PROMESAS) expect(DESCRIPCION_DE_LA_APP).not.toMatch(p);
    expect(manifiesto().description).toBe(DESCRIPCION_DE_LA_APP);
  });
});

describe("recorridoSegun", () => {
  it("encendido: el recorrido de siempre", () => {
    expect(recorridoSegun(ENCENDIDO)).toEqual(RECORRIDO);
  });

  it("apagado: mismos pasos y anclas; cambian los dos del reloj", () => {
    const apagado = recorridoSegun(RELOJ_APAGADO);
    expect(apagado.map((p) => p.ancla)).toEqual(RECORRIDO.map((p) => p.ancla));
    const hoy = apagado.find((p) => p.ancla === "hoy-reloj")!;
    const ajustes = apagado.find((p) => p.ancla === "ajustes-integraciones")!;
    expect(hoy).toMatchObject(TEXTOS_DEL_RELOJ.aMano.tutorialHoy);
    expect(hoy.siNoEsta).toBe("saltar");
    expect(ajustes).toMatchObject(TEXTOS_DEL_RELOJ.aMano.tutorialAjustes);
    for (const p of PROMESAS) expect(todo(apagado)).not.toMatch(p);
  });

  it("con alta de OAuth y sin token: el paso de Hoy no habla de mandar, el de Ajustes invita a conectar", () => {
    const r = recorridoSegun({ automatico: false, conectable: true });
    expect(r.find((p) => p.ancla === "hoy-reloj")).toMatchObject(TEXTOS_DEL_RELOJ.aMano.tutorialHoy);
    expect(r.find((p) => p.ancla === "ajustes-integraciones")).toMatchObject(TEXTOS_DEL_RELOJ.automatico.tutorialAjustes);
  });
});

describe("guiaSegun", () => {
  it("encendido: la guía de siempre", () => {
    expect(guiaSegun(ENCENDIDO)).toEqual(GUIA);
  });

  it("apagado: «Tu reloj» cuenta la descarga y la subida, sin promesas", () => {
    const reloj = guiaSegun(RELOJ_APAGADO).find((s) => s.id === "reloj")!;
    expect(reloj.puntos.join(" ")).toMatch(/Descargar para mi reloj/);
    expect(reloj.puntos.join(" ")).toMatch(/Subir actividad/);
    for (const p of PROMESAS) expect(todo(reloj)).not.toMatch(p);
  });

  it("apagado: «Actividades» no habla de «Traer ahora», que no está", () => {
    const actividades = guiaSegun(RELOJ_APAGADO).find((s) => s.id === "actividades")!;
    expect(actividades.puntos.join(" ")).not.toMatch(/Traer ahora/);
    expect(actividades.puntos.join(" ")).toMatch(/Subir actividad/);
  });
});
