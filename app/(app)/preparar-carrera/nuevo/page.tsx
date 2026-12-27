import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Compartido, nombreCompartido, Pantalla, VOLVER } from "@/components/layout/transiciones";
import { FormularioDeMiInforme } from "@/components/preparacion-carrera/formulario-de-mi-informe";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Icon } from "@/components/ui/icon";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { leerEntradaDelCatalogo } from "@/lib/preparacion-carrera/catalogo-queries";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { leerProductosParaElSelector } from "@/lib/preparacion-carrera/productos-queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { solicitarMiInformeAction } from "../actions";

/**
 * `/preparar-carrera/nuevo?catalogo=<id>[&carrera=<id>]` — confirmar unas
 * pocas respuestas y pedirle a su entrenador el informe de una carrera del
 * catálogo (o de un objetivo suyo enlazado a ella), con lo que va a tomar en
 * carrera (el catálogo de productos; sin él, solo la entrada libre). Nexo no genera: la acción
 * vuelve a la lista. La carrera la comprueba la base al pedir.
 */

export const metadata: Metadata = { title: "Preparar carrera" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function NuevoInformePage({ searchParams }: { searchParams: Promise<{ catalogo?: string; carrera?: string }> }) {
  await requireAthlete();
  const { catalogo, carrera } = await searchParams;
  if (!catalogo || !UUID.test(catalogo) || (carrera && !UUID.test(carrera))) notFound();
  const cliente = await createClient();
  const [entrada, productos] = await Promise.all([leerEntradaDelCatalogo(cliente, catalogo), leerProductosParaElSelector(cliente)]);

  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.pantalla}>
            <header className={s.cabecera}>
              <Link
                href="/preparar-carrera"
                transitionTypes={VOLVER}
                className="-mt-3 -ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable"
              >
                <Icon name="atras" className="size-5" aria-hidden />
                Preparar carrera
              </Link>
            </header>
            {!entrada.ok ? (
              entrada.sinActivar ? (
                <LecturaFallida titulo="Aún no está disponible" descripcion="Preparar carrera llega en breve." />
              ) : (
                <LecturaFallida titulo="No hemos podido cargar la carrera" />
              )
            ) : !entrada.datos ? (
              <LecturaFallida titulo="Esa carrera ya no está en el catálogo" descripcion="Vuelve atrás y elige otra." />
            ) : (
              <section className={cn("vidrio", s.tarjeta)} aria-labelledby="pc-carrera">
                <div className={s.carrera}>
                  <Compartido nombre={nombreCompartido.carrera(carrera ?? entrada.datos.id)}>
                    <h1 id="pc-carrera" className={s.carreraNombre}>
                      {entrada.datos.nombre}
                    </h1>
                  </Compartido>
                  <p className="text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
                    {[entrada.datos.distancia_oficial, fmtFecha(entrada.datos.fecha), entrada.datos.ciudad].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <FormularioDeMiInforme
                  accion={solicitarMiInformeAction}
                  catalogoId={entrada.datos.id}
                  carreraId={carrera ?? null}
                  triatlon={entrada.datos.deporte === "triathlon"}
                  productos={productos.ok ? productos.datos : null}
                />
              </section>
            )}
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
