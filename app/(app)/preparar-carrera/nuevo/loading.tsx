import Link from "next/link";

import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { NombreDeLaCarreraEnEspera } from "@/components/preparacion-carrera/titulo-en-espera";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Esqueleto del formulario del informe: la misma vuelta y la misma tarjeta que
 * la página, con el nombre de la carrera que se tocó en la lista (la otra punta
 * de su elemento compartido) y las primeras preguntas en hueso.
 */
export default function Loading() {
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
            <div className={cn("vidrio", s.tarjeta)} aria-busy="true">
              <span className="sr-only" role="status">
                Cargando la carrera…
              </span>
              <div className={s.carrera} aria-hidden>
                <NombreDeLaCarreraEnEspera />
                <Skeleton className="my-1 h-4 w-3/5" />
              </div>
              {[0, 1, 2].map((i) => (
                <div key={i} className="grid gap-2" aria-hidden>
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-12 w-full rounded-[var(--radio-control)]" />
                </div>
              ))}
            </div>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
