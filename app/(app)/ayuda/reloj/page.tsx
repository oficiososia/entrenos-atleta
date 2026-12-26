import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_LISTA, CLASE_PIE, CLASE_SECCION, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import v from "@/components/cuenta/subpantallas.module.css";
import { cn } from "@/lib/utils";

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
 * Con la base de iPhone (23-dic-2026), como la Guía (`app/(app)/ayuda/page.tsx`):
 * cada plataforma es un título de sección con su tarjeta lisa; dentro, el
 * texto en 15/22 y los pasos como filas con su número; la letra pequeña (lo
 * que no está probado), en el pie gris de la tarjeta.
 *
 * Sin datos del atleta: no lee nada.
 */
function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className={v.pasoLeido}>
      <span aria-hidden className={v.numero}>
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Los pasos numerados: sus filetes arrancan donde el texto, no bajo el número. */
function Pasos({ children }: { children: ReactNode }) {
  return <ol className={cn(v.subfilas, v.conNumero)}>{children}</ol>;
}

function Tarjeta({ id, titulo, pie, children }: { id: string; titulo: string; pie?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`reloj-${id}`} className={v.apartado}>
      <h2 id={`reloj-${id}`} className={CLASE_SECCION}>
        {titulo}
      </h2>
      <div className={CLASE_LISTA}>{children}</div>
      {pie ? <p className={CLASE_PIE}>{pie}</p> : null}
    </section>
  );
}

function Carpeta({ children }: { children: ReactNode }) {
  return <span className={v.codigo}>{children}</span>;
}

export default function AyudaDelRelojPage() {
  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page>
          <EntradaEscalonada className="contents">
            <CabeceraDeAjustes
              vuelta={<VolverALaSesion />}
              titulo="Cómo importar el entreno"
              descripcion="El fichero que bajas en «Descargar para mi reloj», paso a paso."
            />

            <GruposDeAjustes>
              <Tarjeta
                id="garmin"
                titulo="Garmin (.FIT)"
                pie={
                  <>
                    No lo hemos probado en todos los modelos. Si no aparece, hay relojes que lo quieren en{" "}
                    <Carpeta>GARMIN › Workouts</Carpeta>. Un reloj que no se abre como unidad en el ordenador no sirve para
                    este camino.
                  </>
                }
              >
                <p className={v.cuerpo}>
                  Garmin Connect no deja subir un entreno desde un fichero: su importación es para actividades. Se pasa al
                  reloj por cable.
                </p>
                <Pasos>
                  <Paso n={1}>Conecta el reloj al ordenador con su cable USB.</Paso>
                  <Paso n={2}>
                    Abre la unidad del reloj y entra en <Carpeta>GARMIN › NewFiles</Carpeta>.
                  </Paso>
                  <Paso n={3}>Copia ahí el .FIT y expulsa el reloj antes de desconectarlo.</Paso>
                  <Paso n={4}>Búscalo en los entrenos del reloj (el menú cambia según el modelo).</Paso>
                </Pasos>
              </Tarjeta>

              <Tarjeta id="intervals" titulo="intervals.icu y otras plataformas">
                <p className={v.cuerpo}>
                  intervals.icu acepta el .FIT (y el .ZWO): súbelo a tu calendario y, si tienes el reloj enlazado allí, te
                  lo manda. Otras plataformas que lean .FIT de entreno lo importan igual; mira su ayuda.
                </p>
              </Tarjeta>

              <Tarjeta
                id="zwift"
                titulo="Zwift (.ZWO, solo bici)"
                pie="El .ZWO va en % de tu FTP: Zwift usa el FTP que tengas puesto en Zwift."
              >
                <Pasos>
                  <Paso n={1}>
                    En el ordenador donde usas Zwift, abre <Carpeta>Documentos › Zwift › Workouts</Carpeta> y entra en la
                    carpeta con tu número.
                  </Paso>
                  <Paso n={2}>Copia ahí el .ZWO y abre Zwift: sale entre tus entrenos personalizados.</Paso>
                </Pasos>
              </Tarjeta>

              <Tarjeta id="que-lleva" titulo="Qué lleva el fichero">
                <ul className={v.subfilas}>
                  <li className={v.cuerpo}>Cada paso con su tiempo o su distancia, y las series como repeticiones.</li>
                  <li className={v.cuerpo}>
                    El objetivo de cada paso en tus zonas: ritmo en carrera y natación, vatios en bici. Si aún no tienes
                    umbral, el paso va sin objetivo y con la zona en su nombre.
                  </li>
                  <li className={v.cuerpo}>Lo que no se mide (la cuesta, la salida en natación, el material) va en la nota del paso.</li>
                </ul>
              </Tarjeta>
            </GruposDeAjustes>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
