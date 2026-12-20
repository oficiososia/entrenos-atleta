import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { LogoDeMarca } from "@/components/brand/logo-de-marca";
import { Cielo } from "@/components/layout/cielo";
import { Page, Prose } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";

import { EnlacesLegales } from "./enlaces-legales";
import { idDeSeccion } from "./seccion";
import { VolverDeLegal } from "./volver";
import s from "./marco-legal.module.css";

/**
 * EL MARCO DE LOS TEXTOS LEGALES (pulido 9-nov-2026, C-32): `/privacidad` y
 * `/terminos` eran una página blanca suelta, sin cielo, sin logo y sin vuelta,
 * de 11 000 px a 390 sin un índice. Ahora van dentro del sistema de Amanecer:
 *
 *  · el cielo corto con «‹ Volver», el logo y el título encima;
 *  · un índice PLEGABLE (`<details>`, sin JavaScript) con un enlace a cada
 *    apartado, que lleva el `id` que pone `<Seccion>` (`idDeSeccion`);
 *  · el texto en una tarjeta de vidrio (`.vidrio concentrica`) a `--fs-4`.
 *
 * La medida de lectura sigue siendo la de `<Prose>`, centrada (`mx-auto`)
 * porque estas rutas van fuera del shell. Lo usan las dos páginas legales, con
 * `apartados` en el mismo orden que sus `<Seccion n>`. Lo usan las tres:
 * `/privacidad`, `/terminos` y `/aviso-legal` (10-nov-2026), con su versión
 * junto a la fecha y, al pie, los enlaces entre ellas (`<EnlacesLegales>`).
 */
export function MarcoLegal({
  titulo,
  actualizada,
  version,
  apartados,
  children,
}: {
  titulo: string;
  actualizada: string;
  /**
   * La versión del texto («privacidad-2026-11-10.1»). Se enseña con la fecha:
   * cuando un consentimiento o una aceptación citen este texto, citan esta
   * versión (RGPD art. 7.1: qué texto vio y cuándo).
   */
  version: string;
  /** Los títulos de los apartados, en orden: el 1.º es `<Seccion n={1}>`. */
  apartados: readonly string[];
  children: ReactNode;
}) {
  return (
    // La región principal (axe, QA 9-nov X-07: «/privacidad sin <main>»).
    <main id="contenido">
      <Cielo alto="corto">
        <Page>
          <Prose className="mx-auto">
            <div className={s.columna}>
              <header className={s.cabecera}>
                <VolverDeLegal />
                <LogoDeMarca size={28} tone="cielo" className={s.logo} />
                <h1 className={s.titulo}>{titulo}</h1>
                <p className={s.fecha}>
                  Última actualización: {actualizada} · Versión {version}
                </p>
              </header>

              <details className={cn("vidrio concentrica", s.indice)}>
                <summary className={cn("pulsable", s.indiceResumen)}>
                  Apartados
                  <ChevronDown className={s.indiceFlecha} aria-hidden />
                </summary>
                <ol className={s.indiceLista}>
                  {apartados.map((apartado, i) => (
                    <li key={apartado}>
                      <a href={`#${idDeSeccion(i + 1)}`} className={cn("pulsable", s.indiceEnlace)}>
                        <span className={s.indiceNumero}>{i + 1}.</span>
                        {apartado}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>

              <article className={cn("vidrio concentrica", s.texto)}>{children}</article>

              <EnlacesLegales tono="texto" />
            </div>
          </Prose>
        </Page>
      </Cielo>
    </main>
  );
}
