// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";

import { PaginaDeTusDatos, PaginaDelEnlacePersonal } from "./pagina-del-enlace-personal";

const nada = async () => {};

const PENDIENTE: LoQueTenemos = {
  peticionId: "x",
  email: null,
  avisoPorCorreo: false,
  tramoEdad: "18_o_mas",
  actualizarD7: false,
  respuestas: {},
  fechaCarrera: "2026-12-06",
  pedidaAt: "2026-11-30T18:12:00Z",
  confirmadaAt: null,
  carrera: { clave: "maraton-valencia", nombre: "Maratón de Valencia", edicion: 2026, ciudad: "Valencia" },
  casillas: [],
  listaComercial: false,
  informe: null,
  estado: "pendiente",
  rechazoMotivo: null,
  preparando: false,
  listoHacia: null,
  avisoListo: null,
  entregadoAt: null,
  crudo: {},
} as unknown as LoQueTenemos;

const pintar = (nuevo: boolean) =>
  renderToStaticMarkup(
    <PaginaDelEnlacePersonal
      t={PENDIENTE}
      ficha="f"
      enlace="https://nexo.example/preparar/mis-datos/f"
      entrenador="Lucía"
      nuevo={nuevo}
      mapas={null}
      acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }}
    />,
  );

describe("el enlace personal tras pedir (3-dic): el estado primero, el enlace en pequeño debajo", () => {
  it("recién pedida: «Pedido.», el estado y, DEBAJO, «Guarda esta página» con su aviso", () => {
    const html = pintar(true);
    expect(html).toContain("Pedido. Tu plan está en marcha.");
    expect(html).not.toMatch(/revisad|lo revisa|revisarlo/);
    expect(html).toContain("Aparecerá aquí, en esta página.");
    const estado = html.indexOf("Cómo va");
    const guarda = html.indexOf("Guarda esta página");
    expect(estado).toBeGreaterThan(-1);
    expect(guarda).toBeGreaterThan(estado);
    expect(html).toContain("Copiar enlace");
    expect(html).toContain("no podemos recuperarla: solo guardamos una huella cifrada");
    expect(html).toContain("30 días después de la carrera");
    // La caja grande de antes ya no está.
    expect(html).not.toContain("Tu enlace personal");
    expect(html).not.toContain("Guárdalo: es tu acceso");
  });

  it("vuelta más tarde: sin «Pedido.», el mismo estado y el botón a «Tus datos» (su página, 6-dic)", () => {
    const html = pintar(false);
    expect(html).not.toContain("Pedido. ");
    expect(html).toContain("Tu plan para Maratón de Valencia");
    expect(html).toContain("Guarda esta página");
    expect(html).toContain('href="/preparar/mis-datos/f/datos"');
    expect(html).not.toContain('id="tus-datos"');
    expect(html).not.toContain("Borrar todo");
  });
});

describe("con el plan listo: el plan primero", () => {
  it("encima solo la tira de una línea; ni el bloque entero ni «Tus datos» en el plan: un botón a su página (6-dic)", async () => {
    const FILA = (await import("@/lib/preparacion-carrera/fila-de-muestra.json")).default as unknown as NonNullable<LoQueTenemos["informe"]>;
    const informe = { ...FILA, secciones: (FILA.secciones as Array<{ visible: boolean }>).map((x) => ({ ...x, visible: true })) } as unknown as NonNullable<LoQueTenemos["informe"]>;
    const html = renderToStaticMarkup(
      <PaginaDelEnlacePersonal
        t={{ ...PENDIENTE, estado: "listo", informe, entregadoAt: "2026-12-01T19:52:00Z" } as LoQueTenemos}
        ficha="f"
        enlace="https://nexo.example/preparar/mis-datos/f"
        entrenador="Lucía"
        nuevo
        mapas={null}
        acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }}
      />,
    );
    const tira = html.indexOf("Guarda esta página");
    const plan = html.indexOf("Antes de usar este plan");
    expect(tira).toBeGreaterThan(-1);
    expect(plan).toBeGreaterThan(tira);
    expect(html).not.toContain("añádela a favoritos");
    expect(html).not.toContain("no podemos recuperarla");
    expect(html).not.toContain('id="tus-datos"');
    expect(html).not.toContain("Borrar todo");
    expect(html).toContain('href="/preparar/mis-datos/f/datos"');
  });
});

describe("«Tus datos», en su página (6-dic)", () => {
  const pintarDatos = (borrar: boolean, hecho?: string) =>
    renderToStaticMarkup(
      <PaginaDeTusDatos
        t={PENDIENTE}
        ficha="f"
        enlace="https://nexo.example/preparar/mis-datos/f"
        contacto="datos@example.com"
        hecho={hecho}
        borrar={borrar}
        acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }}
      />,
    );

  it("volver al plan, «Guarda esta página» entera y, debajo, lo que tenemos con sus acciones", () => {
    const html = pintarDatos(false);
    expect(html).toContain('href="/preparar/mis-datos/f"');
    const guarda = html.indexOf("no podemos recuperarla");
    const datos = html.indexOf('id="tus-datos"');
    expect(guarda).toBeGreaterThan(-1);
    expect(datos).toBeGreaterThan(guarda);
    expect(html).toContain("Descargar mis datos (JSON)");
    expect(html).toContain('href="/preparar/mis-datos/f/datos?borrar=1"');
  });

  it("borrar pide confirmación y «No, volver» se queda en la página de los datos; el aviso de hecho, arriba", () => {
    const html = pintarDatos(true, "baja");
    expect(html).toContain("Sí, borrar todo ahora");
    expect(html).toContain('href="/preparar/mis-datos/f/datos"');
    expect(html).toContain("Hecho: ya no recibirás avisos de Nexo.");
  });
});
