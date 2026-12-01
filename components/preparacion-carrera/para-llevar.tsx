"use client";

/**
 * «PARA LLEVAR» en el informe entregado (PROPUESTA-MEJORAS-2026-11-30 A1, A2 y A5): un
 * botón junto a «Guardar en PDF» que abre un diálogo con la PULSERA (hoja A4 para
 * imprimir o guardar en PDF, en su talla), el FONDO DE PANTALLA (PNG del tamaño de este
 * móvil) y el ENTRENO PARA EL RELOJ (.FIT). Todo se hace aquí, en el aparato: no sube
 * nada ni llama a ninguna API.
 *
 * Recibe el `PlanParaLlevar` ya hecho en el servidor (`planParaLlevar` de la fila que la
 * RLS da: solo lo que el entrenador aprobó). Sin nada que llevar, no se pinta.
 * Lo dibujan `lib/preparacion-carrera/exportar/` (pulsera, fondo, reloj); el diálogo es
 * un `<dialog>` nativo (va fuera del marco de la app: aquí no hay capa de hojas).
 * Lo monta `app/informe-carrera/[id]/page.tsx`.
 */
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { abrirParaImprimir, descargar, pantallaDeEsteAparato, svgAPng } from "@/lib/preparacion-carrera/exportar/en-el-navegador";
import { fondoDePantalla, nombreDelFondo, PANTALLAS, tamanoDelFondo } from "@/lib/preparacion-carrera/exportar/fondo";
import { hayAlgoQueLlevar, vaAlReloj, type PlanParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { hojaDeLaPulsera, TALLAS, type Talla } from "@/lib/preparacion-carrera/exportar/pulsera";
import { ficheroDelReloj } from "@/lib/preparacion-carrera/exportar/reloj";

const OPCIONES_DE_TALLA = (Object.keys(TALLAS) as Talla[]).map((t) => ({ id: t, etiqueta: t }));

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

export function ParaLlevar({ plan }: { plan: PlanParaLlevar | null }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [talla, setTalla] = useState<Talla>("M");
  const [aviso, setAviso] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState<"fondo" | null>(null);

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

  const pulsera = () => {
    setAviso(abrirParaImprimir(hojaDeLaPulsera(plan, talla, { imprimir: true })) ? null : "El navegador no dejó abrir la hoja: permite las ventanas emergentes y vuelve a probar.");
  };
  const fondo = async () => {
    setHaciendo("fondo");
    setAviso(null);
    try {
      const p = pantallaDeEsteAparato() ?? PANTALLAS[0];
      const t = tamanoDelFondo(p.ancho, p.alto);
      const png = await svgAPng(fondoDePantalla(plan, t), t.ancho, t.alto);
      await compartirODescargar(png, nombreDelFondo(plan, t));
    } catch {
      setAviso("No se pudo crear la imagen en este navegador.");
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
      <Button type="button" variant="outline" size="sm" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        Para llevar
      </Button>
      <dialog
        ref={dialogo}
        aria-labelledby="para-llevar-titulo"
        onClick={(e) => {
          if (e.target === dialogo.current) setAbierto(false);
        }}
        className="m-auto w-[min(440px,calc(100vw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[20px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 text-[color:var(--color-fg)] backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="para-llevar-titulo" className="text-[length:var(--fs-6)] font-extrabold">
              Para llevar
            </h2>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(false)}>
              Cerrar
            </Button>
          </div>

          <section className={fila} aria-label="Pulsera">
            <h3 className={titulo}>Pulsera</h3>
            <SelectorSegmentado opciones={OPCIONES_DE_TALLA} valor={talla} onCambio={setTalla} etiqueta="Talla de la muñeca" />
            <Button type="button" variant="oro" size="md" onClick={pulsera}>
              Imprimir o guardar en PDF
            </Button>
            <p className={nota}>Muñeca {TALLAS[talla].muneca} · imprime a tamaño real (100 %).</p>
          </section>

          <section className={fila} aria-label="Fondo de pantalla">
            <h3 className={titulo}>Fondo de pantalla</h3>
            <Button type="button" variant="outline" size="md" loading={haciendo === "fondo"} onClick={fondo}>
              Descargar imagen
            </Button>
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
