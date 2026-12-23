/**
 * LA PORTADA DE ANALÍTICA (dirección A · Resumen, 23-dic-2026): «Tu forma»
 * arriba y la lista «Más análisis», cinco filas que empujan cada una a su
 * pantalla. Cualquier gráfica queda a dos toques.
 *
 * La página y su esqueleto (`loading.tsx`) pintan ESTE mismo armazón y solo
 * cambian lo que va en cada hueco, así que al llegar los datos nada se mueve:
 * cada fila mide 60 px con o sin datos, y su cifra y su mini gráfica tienen la
 * caja reservada.
 */
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { Page } from "@/components/layout/layouts";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { Compartido, IR_AL_DETALLE, VOLVER, Pantalla } from "@/components/layout/transiciones";
import { Icon, type NombreIcono } from "@/components/ui/icon";
import s from "./analitica.module.css";

export type IdDeAnalisis = "volumen" | "zonas" | "marcas" | "potencia" | "carrera";

export const ANALISIS: readonly {
  id: IdDeAnalisis;
  /** En la fila de la lista. */
  titulo: string;
  /** En la barra de su pantalla (corto: cabe centrado junto a «Analítica»). */
  corto: string;
  icono: NombreIcono;
  color: string;
}[] = [
  { id: "volumen", titulo: "Volumen", corto: "Volumen", icono: "analitica", color: "var(--ico-volumen)" },
  { id: "zonas", titulo: "Tiempo en zonas", corto: "Zonas", icono: "pulso", color: "var(--ico-zonas)" },
  { id: "marcas", titulo: "Mejores marcas", corto: "Marcas", icono: "tiempo", color: "var(--ico-marcas)" },
  { id: "potencia", titulo: "Potencia en bici", corto: "Potencia", icono: "potencia", color: "var(--ico-potencia)" },
  { id: "carrera", titulo: "Carrera", corto: "Carrera", icono: "carrera", color: "var(--ico-carrera)" },
];

/** El nombre del elemento compartido entre la fila y el título de su pantalla. */
const compartido = (id: IdDeAnalisis) => `analitica-${id}`;

export function Portada({
  forma,
  cifra,
  mini,
  pie,
}: {
  /** El bloque «Tu forma» (o su esqueleto). */
  forma: ReactNode;
  /** La cifra clave de cada fila (o su hueso). */
  cifra: Record<IdDeAnalisis, ReactNode>;
  /** La mini gráfica de cada fila (o nada). */
  mini: Record<IdDeAnalisis, ReactNode>;
  /** Lo que matiza, al final: nada de arriba se mueve cuando llega. */
  pie?: ReactNode;
}) {
  return (
    <Pantalla>
      <Page className={s.pagina}>
        <CabeceraGrande titulo="Analítica" subtitulo="Tu forma y tus números, de un vistazo" />
        <div className={s.portada}>
          {/* `#carga`: adonde lleva «Ver tu forma» desde Hoy. */}
          <section id="carga" className={s.seccion} aria-labelledby="analitica-forma">
            <h2 id="analitica-forma">Tu forma</h2>
            {forma}
          </section>

          <section className={s.seccion} aria-labelledby="analitica-mas">
            <h2 id="analitica-mas">Más análisis</h2>
            <ul className={s.lista} data-tour="analitica-zonas">
              {ANALISIS.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/analitica/${a.id}`}
                    transitionTypes={IR_AL_DETALLE}
                    className={`pulsable-fila ${s.fila}`}
                  >
                    <span className={s.icono} style={{ "--c": a.color } as CSSProperties} aria-hidden>
                      <Icon name={a.icono} />
                    </span>
                    <Compartido nombre={compartido(a.id)}>
                      <span className={s.filaTitulo}>{a.titulo}</span>
                    </Compartido>
                    <div className={s.filaSub}>{cifra[a.id]}</div>
                    <div className={s.filaMini} aria-hidden>
                      {mini[a.id]}
                    </div>
                    <Icon name="atras" className={s.flecha} />
                  </Link>
                </li>
              ))}
            </ul>
            {pie}
          </section>
        </div>
      </Page>
    </Pantalla>
  );
}

/** El armazón de una pantalla de detalle: volver, el título centrado y el contenido. */
export function Detalle({ id, children }: { id: IdDeAnalisis; children: ReactNode }) {
  const a = ANALISIS.find((x) => x.id === id)!;
  return (
    <Pantalla>
      <Page className={s.pagina}>
        <header className={s.barra}>
          <Link href="/analitica" transitionTypes={VOLVER} className={`pulsable ${s.volver}`}>
            <Icon name="atras" />
            Analítica
          </Link>
          <Compartido nombre={compartido(id)}>
            <h1 className={s.barraTitulo}>{a.corto}</h1>
          </Compartido>
        </header>
        {children}
      </Page>
    </Pantalla>
  );
}
