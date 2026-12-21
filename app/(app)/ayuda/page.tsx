import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { casillaClassName } from "@/components/ui/casilla";
import { buttonClassName } from "@/components/ui/button-clases";
import { recorridoSegun } from "@/components/bienvenida/recorrido";
import { leerEstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico-servidor";
import { GLOSARIO, type ClaveDeTermino } from "@/lib/ayuda/glosario";
import { anclaDeTermino, guiaSegun } from "@/lib/ayuda/guia";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Guía de Nexo",
};

/**
 * «Guía de Nexo» (`/ayuda`): cada pantalla en llano y, al final, todas las
 * siglas. Se llega desde Ajustes (grupo «Ayuda») y desde el último paso del
 * tutorial (`components/bienvenida/recorrido.ts`, `enlace`).
 *
 * Solo PINTA. Las secciones son `lib/ayuda/guia.ts`; la frase con que abre
 * cada una es la del paso del tutorial de esa pantalla (no se copia), y las
 * siglas, `lib/ayuda/glosario.ts` entero (el mismo texto que el «?»).
 *
 * Sin datos del atleta salvo el interruptor del reloj automático
 * (`leerEstadoDelReloj`), que sin alta de OAuth no lee nada de la base.
 */
export default async function AyudaPage() {
  const reloj = await leerEstadoDelReloj();
  const GUIA = guiaSegun(reloj);
  const delTutorial = new Map(recorridoSegun(reloj).map((p) => [p.ancla, p.texto]));
  const terminos = Object.keys(GLOSARIO) as ClaveDeTermino[];

  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page>
          <EntradaEscalonada className="flex flex-col gap-6 lg:max-w-[calc((100%-16px)*2/3)]">
            <CabeceraDeAjustes
              volver
              titulo="Guía de Nexo"
              descripcion="Qué hay en cada pantalla y qué significa cada palabra rara."
            />

            {/* El índice: una fila que se desliza (guía de estilo §5). */}
            <nav aria-label="Pantallas de la guía">
              <DesplazableHorizontal
                etiqueta="Pantallas"
                anteriores="Ver pantallas anteriores"
                siguientes="Ver más pantallas"
                clasePista="flex gap-2"
              >
                {[...GUIA.map((s) => ({ id: s.id, titulo: s.titulo })), { id: "palabras", titulo: "Palabras" }].map((s) => (
                  <a key={s.id} href={`#${s.id}`} className={cn(casillaClassName(false), "whitespace-nowrap")}>
                    {s.titulo}
                  </a>
                ))}
              </DesplazableHorizontal>
            </nav>

            {GUIA.map((s) => {
              const entrada = s.recorrido ? delTutorial.get(s.recorrido) : undefined;
              return (
                <section
                  key={s.id}
                  id={s.id}
                  aria-labelledby={`guia-${s.id}`}
                  className="vidrio relleno-tarjeta flex scroll-mt-4 flex-col gap-3"
                >
                  <h2 id={`guia-${s.id}`} className="text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
                    {s.titulo}
                  </h2>
                  {entrada ? (
                    <p className="text-[length:var(--fs-5)] leading-relaxed text-[color:var(--color-fg)]">{entrada}</p>
                  ) : null}
                  <ul className="flex list-disc flex-col gap-2 pl-5 text-[length:var(--fs-5)] leading-relaxed text-[color:var(--color-fg)] marker:text-[color:var(--color-fg-subtle)]">
                    {s.puntos.map((punto) => (
                      <li key={punto}>{punto}</li>
                    ))}
                  </ul>
                  {s.terminos?.length ? (
                    <p className="flex flex-wrap items-center gap-2 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                      <span>Palabras:</span>
                      {s.terminos.map((t) => (
                        <a key={t} href={`#${anclaDeTermino(t)}`} className={casillaClassName(false)}>
                          {GLOSARIO[t].nombre}
                        </a>
                      ))}
                    </p>
                  ) : null}
                  {s.ruta ? (
                    <Link
                      href={s.ruta.href}
                      transitionTypes={IR_AL_DETALLE}
                      className={cn(buttonClassName({ variant: "outline", size: "sm" }), "self-start")}
                    >
                      {s.ruta.texto}
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  ) : null}
                </section>
              );
            })}

            {/* EL GLOSARIO entero, el mismo texto del «?» de cada métrica. */}
            <section id="palabras" aria-labelledby="guia-palabras" className="vidrio relleno-tarjeta flex scroll-mt-4 flex-col gap-3">
              <h2 id="guia-palabras" className="text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
                Palabras que verás
              </h2>
              <dl className="flex flex-col divide-y divide-[color:var(--color-border-subtle)]">
                {terminos.map((clave) => {
                  const t = GLOSARIO[clave];
                  return (
                    <div key={clave} id={anclaDeTermino(clave)} className="flex scroll-mt-4 flex-col gap-1 py-3 first:pt-0 last:pb-0">
                      <dt className="text-[length:var(--fs-5)] font-bold text-[color:var(--color-fg)]">{t.nombre}</dt>
                      <dd className="text-[length:var(--fs-5)] leading-relaxed text-[color:var(--color-fg)]">{t.definicion}</dd>
                      <dd className="text-[length:var(--fs-3)] leading-snug text-[color:var(--color-fg-muted)]">{t.fuente}</dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
