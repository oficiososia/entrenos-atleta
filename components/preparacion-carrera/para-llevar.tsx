"use client";

/**
 * «PARA LLEVAR» en el plan entregado (PROPUESTA-MEJORAS-2026-11-30 A1, A2 y A5; mejoras del
 * día de la carrera del 4-dic, «Si yo fuera corredor» 1 y 2): un botón que abre un diálogo con
 *   · la FICHA DEL DÍA: una pantalla con la mañana (despertarse → salida), el ritmo de salida y
 *     los km de geles y puestos, para guardarla en Fotos y abrirla sin cobertura;
 *   · el FONDO DE PANTALLA: el ritmo por tramos, los geles y los puestos, en grande, para la
 *     pantalla de bloqueo;
 *   · la PULSERA (hoja A4 para imprimir o guardar en PDF, en su talla) y el ENTRENO PARA EL
 *     RELOJ (.FIT).
 * Lo que llevan las dos imágenes es UNO (`contenidoDelFondo`, `exportar/fondo.ts`). Con
 * `imagenes` (el enlace personal), son PNG del SERVIDOR (`dia.png`, `imagen-del-dia.tsx`):
 * se ven aquí mismo y se guardan con «Guardar imagen» o manteniéndolas pulsadas, también
 * dentro de Instagram (allí no hay descargas: el botón abre la imagen). Sin `imagenes` (Nexo
 * con sesión), se dibujan aquí, en el aparato (SVG → PNG). Nada sube a ningún sitio.
 *
 * Recibe el `PlanParaLlevar` ya hecho en el servidor (`planParaLlevar` de la fila que la RLS
 * da: solo lo que el entrenador aprobó). Sin nada que llevar, no se pinta. El diálogo es un
 * `<dialog>` nativo. Lo montan `app/informe-carrera/[id]/page.tsx` y, en la portada del plan
 * del enlace personal, `pagina-del-enlace-personal.tsx` (`destacado`: en oro).
 *
 * EL RECORDATORIO (6-dic, el dueño): con `destacado`, al bajar por el plan y perder de vista
 * el botón, una burbuja abajo recuerda lo que se guarda aquí, con su botón y una ✕. Cerrada o
 * usada «Para llevar», no vuelve en ese navegador (`CLAVE_DEL_RECORDATORIO`: solo un «ya
 * visto», nada de la persona). No sale al imprimir.
 */
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { abrirParaImprimir, descargar, pantallaDeEsteAparato, svgAPng } from "@/lib/preparacion-carrera/exportar/en-el-navegador";
import { fondoDePantalla, nombreDelFondo, PANTALLAS, tamanoDelFondo, type ModoDelFondo } from "@/lib/preparacion-carrera/exportar/fondo";
import { hayAlgoQueLlevar, vaAlReloj, type PlanParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { hojaDeLaPulsera, TALLAS, type Talla } from "@/lib/preparacion-carrera/exportar/pulsera";
import { ficheroDelReloj } from "@/lib/preparacion-carrera/exportar/reloj";
import { navegadorDeApp } from "@/lib/preparacion-carrera/recordatorios";

const OPCIONES_DE_TALLA = (Object.keys(TALLAS) as Talla[]).map((t) => ({ id: t, etiqueta: t }));

/** Las dos imágenes, en el orden del diálogo. */
const IMAGENES: Array<{ modo: ModoDelFondo; titulo: string; nota: string }> = [
  { modo: "ficha", titulo: "Ficha del día", nota: "La mañana, el ritmo de salida y los km de geles y puestos. Guárdala en Fotos: se abre sin cobertura." },
  { modo: "bloqueo", titulo: "Fondo de pantalla", nota: "Ritmo por tramos, geles y puestos, para la pantalla de bloqueo." },
];

/** «Ya visto» del recordatorio, en este navegador. Solo esa marca: nada de la persona ni del plan. */
export const CLAVE_DEL_RECORDATORIO = "nexo:para-llevar:recordado";

const yaRecordado = () => {
  try {
    return window.localStorage.getItem(CLAVE_DEL_RECORDATORIO) === "1";
  } catch {
    return false;
  }
};
const marcarRecordado = () => {
  try {
    window.localStorage.setItem(CLAVE_DEL_RECORDATORIO, "1");
  } catch {
    // Sin almacenamiento (modo privado): vuelve a salir otro día; no pasa nada.
  }
};

/** Lo que dice la burbuja: lo que de verdad hay para llevar en ESTE plan. */
export function textoDelRecordatorio(alReloj: boolean): string {
  return `Para el día de la carrera: guarda en el móvil la ficha del día y el fondo de pantalla, imprime la pulsera${alReloj ? " y pasa el entreno al reloj" : ""}.`;
}

/** Comparte el fichero (en el móvil: «Guardar imagen» va a Fotos) o, si no se puede, lo descarga. */
async function compartirODescargar(datos: Blob, nombre: string): Promise<void> {
  const f = typeof File === "function" ? new File([datos], nombre, { type: datos.type }) : null;
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (f && nav.canShare?.({ files: [f] }) && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await nav.share({ files: [f] });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  descargar(datos, nombre);
}

/** La dirección del PNG de una imagen, del tamaño de esta pantalla. */
export const direccionDeLaImagen = (base: string, modo: ModoDelFondo, t: { ancho: number; alto: number }) => `${base}?modo=${modo}&w=${t.ancho}&h=${t.alto}`;

export function ParaLlevar({ plan, imagenes, destacado = false }: { plan: PlanParaLlevar | null; imagenes?: string; destacado?: boolean }) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [talla, setTalla] = useState<Talla>("M");
  const [aviso, setAviso] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState<ModoDelFondo | null>(null);
  // El tamaño de ESTA pantalla y si es el navegador de una app: solo se saben en el aparato (al abrir).
  const [pantalla, setPantalla] = useState<{ ancho: number; alto: number }>(() => tamanoDelFondo(PANTALLAS[0].ancho, PANTALLAS[0].alto));
  const [enApp, setEnApp] = useState(false);
  // El recordatorio (solo `destacado`): el botón se ha quedado ARRIBA, fuera de la vista, y aún no se ha visto.
  const ancla = useRef<HTMLSpanElement>(null);
  const [botonArriba, setBotonArriba] = useState(false);
  const [recordado, setRecordado] = useState(true);

  useEffect(() => {
    if (!destacado || yaRecordado()) return;
    const el = ancla.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    setRecordado(false);
    const o = new IntersectionObserver(([e]) => setBotonArriba(!e!.isIntersecting && e!.boundingClientRect.top < 0));
    o.observe(el);
    return () => o.disconnect();
  }, [destacado]);
  const olvidarRecordatorio = () => {
    marcarRecordado();
    setRecordado(true);
  };

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    const cerrar = () => setAbierto(false);
    d.addEventListener("close", cerrar);
    return () => d.removeEventListener("close", cerrar);
  }, []);

  if (!hayAlgoQueLlevar(plan)) return null;
  const alReloj = vaAlReloj(plan);

  const abrir = () => {
    const p = pantallaDeEsteAparato() ?? PANTALLAS[0];
    setPantalla(tamanoDelFondo(p.ancho, p.alto));
    setEnApp(!!navegadorDeApp(navigator.userAgent));
    setAbierto(true);
    if (destacado) olvidarRecordatorio();
  };
  const pulsera = () => {
    setAviso(abrirParaImprimir(hojaDeLaPulsera(plan, talla, { imprimir: true })) ? null : "El navegador no dejó abrir la hoja: permite las ventanas emergentes y vuelve a probar.");
  };
  /** Sin `imagenes`: el PNG se dibuja aquí (SVG → lienzo). */
  const dibujar = async (modo: ModoDelFondo) => {
    setHaciendo(modo);
    setAviso(null);
    try {
      const png = await svgAPng(fondoDePantalla(plan, pantalla, modo), pantalla.ancho, pantalla.alto);
      await compartirODescargar(png, nombreDelFondo(plan, pantalla, modo));
    } catch {
      setAviso("No se pudo crear la imagen en este navegador.");
    } finally {
      setHaciendo(null);
    }
  };
  /** Con `imagenes`: en el móvil, a «Compartir» (Guardar imagen); si no, el enlace descarga. Dentro de una app, el enlace abre la imagen. */
  const guardar = async (e: MouseEvent<HTMLAnchorElement>, modo: ModoDelFondo, url: string) => {
    if (enApp) return;
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (!nav.canShare || !window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    setHaciendo(modo);
    setAviso(null);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      await compartirODescargar(await r.blob(), nombreDelFondo(plan, pantalla, modo));
    } catch {
      // `assign` y no `href =`: lo mismo (navegar a la imagen), sin mutar un global dentro del componente (react-hooks/immutability).
      window.location.assign(url);
    } finally {
      setHaciendo(null);
    }
  };
  const reloj = () => {
    const f = ficheroDelReloj(plan, new Date());
    if (!f) return;
    descargar(new Blob([f.bytes.slice().buffer], { type: "application/vnd.ant.fit" }), f.nombre);
  };

  const fila = "flex flex-col gap-2 border-t border-[color:var(--color-border-subtle)] pt-4";
  const titulo = "text-[length:var(--fs-4)] font-bold text-[color:var(--color-fg)]";
  const nota = "text-[length:var(--fs-3)] leading-snug text-[color:var(--color-fg-muted)]";

  return (
    <>
      <span ref={ancla} className="inline-flex">
        <Button type="button" variant={destacado ? "oro" : "outline"} size="sm" aria-haspopup="dialog" onClick={abrir}>
          Para llevar
        </Button>
      </span>
      {destacado && botonArriba && !recordado && !abierto ? (
        <aside
          aria-label="Recordatorio: Para llevar"
          data-recordatorio-para-llevar
          className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-[380px] items-start gap-3 rounded-[16px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 text-[color:var(--color-fg)] shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)] print:hidden sm:left-auto sm:right-5"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="m-0 text-[length:var(--fs-3)] leading-snug">{textoDelRecordatorio(alReloj)}</p>
            <Button type="button" variant="oro" size="sm" className="self-start" aria-haspopup="dialog" onClick={abrir}>
              Para llevar
            </Button>
          </div>
          <button type="button" onClick={olvidarRecordatorio} aria-label="Cerrar el recordatorio" className="-m-1 grid size-9 shrink-0 place-items-center rounded-full text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2,transparent)]">
            <X className="size-4" aria-hidden />
          </button>
        </aside>
      ) : null}
      <dialog
        ref={dialogo}
        aria-labelledby={`${id}-titulo`}
        onClick={(e) => {
          if (e.target === dialogo.current) setAbierto(false);
        }}
        className="m-auto w-[min(440px,calc(100vw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[20px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 text-[color:var(--color-fg)] backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-titulo`} className="text-[length:var(--fs-6)] font-extrabold">
              Para llevar
            </h2>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(false)}>
              Cerrar
            </Button>
          </div>

          {IMAGENES.map((m) => {
            const url = imagenes ? direccionDeLaImagen(imagenes, m.modo, pantalla) : null;
            return (
              <section key={m.modo} className={fila} aria-label={m.titulo} data-imagen-del-dia={m.modo}>
                <h3 className={titulo}>{m.titulo}</h3>
                <p className={nota}>{m.nota}</p>
                {url ? (
                  <>
                    {/* La imagen misma: se guarda manteniéndola pulsada (también en Instagram). Solo se pide con el diálogo abierto. */}
                    {abierto ? (
                      // eslint-disable-next-line @next/next/no-img-element -- un PNG personal, sin optimizar ni cachear
                      <img src={url} alt={`${m.titulo}: vista previa`} width={pantalla.ancho} height={pantalla.alto} className="mx-auto h-auto w-[52%] max-w-[200px] rounded-[14px] border border-[color:var(--color-border)]" />
                    ) : null}
                    <a
                      href={url}
                      download={enApp ? undefined : nombreDelFondo(plan, pantalla, m.modo)}
                      onClick={(e) => void guardar(e, m.modo, url)}
                      aria-busy={haciendo === m.modo || undefined}
                      className={buttonClassName({ variant: m.modo === "ficha" ? "oro" : "outline", size: "md" })}
                    >
                      Guardar imagen
                    </a>
                    {enApp ? <p className={nota}>Mantén pulsada la imagen y elige «Guardar» o «Añadir a Fotos».</p> : null}
                  </>
                ) : (
                  <Button type="button" variant={m.modo === "ficha" ? "oro" : "outline"} size="md" loading={haciendo === m.modo} onClick={() => void dibujar(m.modo)}>
                    Guardar imagen
                  </Button>
                )}
              </section>
            );
          })}

          <section className={fila} aria-label="Pulsera">
            <h3 className={titulo}>Pulsera</h3>
            <SelectorSegmentado opciones={OPCIONES_DE_TALLA} valor={talla} onCambio={setTalla} etiqueta="Talla de la muñeca" />
            <Button type="button" variant="outline" size="md" onClick={pulsera}>
              Imprimir o guardar en PDF
            </Button>
            <p className={nota}>Muñeca {TALLAS[talla].muneca} · imprime a tamaño real (100 %).</p>
          </section>

          <section className={fila} aria-label="Reloj">
            <h3 className={titulo}>Reloj</h3>
            <Button type="button" variant="outline" size="md" disabled={!alReloj} onClick={reloj}>
              Descargar entreno .FIT
            </Button>
            <p className={nota}>
              {alReloj ? "Garmin: por cable, a la carpeta GARMIN/NewFiles. Otros relojes: impórtalo en intervals.icu o en la app de tu reloj." : "Sin ritmo por tramos para esta carrera."}
            </p>
          </section>

          {aviso ? (
            <p role="alert" className={nota}>
              {aviso}
            </p>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
