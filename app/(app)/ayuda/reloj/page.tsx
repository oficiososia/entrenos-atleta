import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";

import { VolverALaSesion } from "./volver";

export const metadata: Metadata = {
  title: "Cómo importar el entreno en tu reloj",
};

/**
 * «Cómo importarlo» (`/ayuda/reloj`): la ayuda de «Descargar para mi reloj»
 * (`components/descargar-al-reloj/`). Corta y SIN PROMETER lo que no está
 * comprobado (21-dic-2026):
 *
 *  · Garmin Connect, en su web, importa actividades y recorridos, no entrenos:
 *    así lo cuentan sus propios foros, y no hay documentación oficial que diga
 *    lo contrario. Por eso el camino que se explica es el cable: copiar el
 *    .FIT en `GARMIN/NewFiles`. También eso varía según el modelo (hay quien
 *    lo tiene que poner en `GARMIN/Workouts`) y se dice.
 *  · intervals.icu sí acepta .FIT y .ZWO (su API de eventos lo documenta, ver
 *    `lib/publish/fichero-entreno.ts` en entrenos-online).
 *  · Zwift: la carpeta de entrenos propios del ordenador.
 *
 * Sin datos del atleta: no lee nada.
 */
function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full bg-[color:var(--color-surface-2)] text-[length:var(--fs-3)] font-bold text-[color:var(--color-fg-muted)]"
      >
        {n}
      </span>
      <span className="min-w-0 pt-0.5">{children}</span>
    </li>
  );
}

function Tarjeta({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`reloj-${id}`} className="vidrio relleno-tarjeta flex scroll-mt-4 flex-col gap-3">
      <h2 id={`reloj-${id}`} className="text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
        {titulo}
      </h2>
      <div className="flex flex-col gap-3 text-[length:var(--fs-5)] leading-relaxed text-[color:var(--color-fg)]">{children}</div>
    </section>
  );
}

const CARPETA = "whitespace-nowrap rounded-md bg-[color:var(--color-surface-2)] px-1.5 py-0.5 font-mono text-[0.9em]";

export default function AyudaDelRelojPage() {
  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page>
          <EntradaEscalonada className="flex flex-col gap-6 lg:max-w-[calc((100%-16px)*2/3)]">
            <CabeceraDeAjustes
              vuelta={<VolverALaSesion />}
              titulo="Cómo importar el entreno"
              descripcion="El fichero que bajas en «Descargar para mi reloj», paso a paso."
            />

            <Tarjeta id="garmin" titulo="Garmin (.FIT)">
              <p>
                Garmin Connect no deja subir un entreno desde un fichero: su importación es para actividades. Se pasa al
                reloj por cable.
              </p>
              <ol className="flex flex-col gap-3">
                <Paso n={1}>Conecta el reloj al ordenador con su cable USB.</Paso>
                <Paso n={2}>
                  Abre la unidad del reloj y entra en <span className={CARPETA}>GARMIN › NewFiles</span>.
                </Paso>
                <Paso n={3}>Copia ahí el .FIT y expulsa el reloj antes de desconectarlo.</Paso>
                <Paso n={4}>Búscalo en los entrenos del reloj (el menú cambia según el modelo).</Paso>
              </ol>
              <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                No lo hemos probado en todos los modelos. Si no aparece, hay relojes que lo quieren en{" "}
                <span className={CARPETA}>GARMIN › Workouts</span>. Un reloj que no se abre como unidad en el ordenador no
                sirve para este camino.
              </p>
            </Tarjeta>

            <Tarjeta id="intervals" titulo="intervals.icu y otras plataformas">
              <p>
                intervals.icu acepta el .FIT (y el .ZWO): súbelo a tu calendario y, si tienes el reloj enlazado allí, te
                lo manda. Otras plataformas que lean .FIT de entreno lo importan igual; mira su ayuda.
              </p>
            </Tarjeta>

            <Tarjeta id="zwift" titulo="Zwift (.ZWO, solo bici)">
              <ol className="flex flex-col gap-3">
                <Paso n={1}>
                  En el ordenador donde usas Zwift, abre <span className={CARPETA}>Documentos › Zwift › Workouts</span> y
                  entra en la carpeta con tu número.
                </Paso>
                <Paso n={2}>Copia ahí el .ZWO y abre Zwift: sale entre tus entrenos personalizados.</Paso>
              </ol>
              <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                El .ZWO va en % de tu FTP: Zwift usa el FTP que tengas puesto en Zwift.
              </p>
            </Tarjeta>

            <Tarjeta id="que-lleva" titulo="Qué lleva el fichero">
              <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-[color:var(--color-fg-subtle)]">
                <li>Cada paso con su tiempo o su distancia, y las series como repeticiones.</li>
                <li>
                  El objetivo de cada paso en tus zonas: ritmo en carrera y natación, vatios en bici. Si aún no tienes
                  umbral, el paso va sin objetivo y con la zona en su nombre.
                </li>
                <li>Lo que no se mide (la cuesta, la salida en natación, el material) va en la nota del paso.</li>
              </ul>
            </Tarjeta>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
