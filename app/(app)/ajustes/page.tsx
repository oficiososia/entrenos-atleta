import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ChevronRight, Settings, UserRound } from "lucide-react";

import { MainAside, Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { icuOAuthDisponible } from "@/lib/intervals-icu/oauth";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { IntervalsIcuStatusCard } from "@/components/intervals-icu/status-card";
import { InstallCard } from "@/components/pwa/install-card";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * Ajustes del atleta: cómo recibir los entrenos en el reloj (intervals.icu),
 * cómo instalar la app y el opt-in de avisos push (M5) — el hogar natural de
 * futuras preferencias.
 *
 * Enlazada desde la navegación (`components/layout/nav-config.ts`): antes solo
 * se llegaba escribiendo `/ajustes` a mano, lo que dejaba los avisos push
 * efectivamente escondidos.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ ESTA PANTALLA SE COMPONE ASÍ (rediseño por ancho, fase de rutas)
 * ─────────────────────────────────────────────────────────────────────────
 * «Ajustes» padecía la «enfermedad B»: una sola columna de `max-w-2xl`
 * —672px— con 336px de canalón muerto por lado a 1440px, y sus dos filas de
 * enlace («Mi perfil», «Strava») estiradas a 672px con un icono de 36px, dos
 * líneas de texto y un chevron `ml-auto` empujado a ~600px de lo que anuncia.
 *
 * La primitiva es `<MainAside>` porque esta pantalla SÍ tiene una pieza que
 * manda y otra que acompaña, y no dos mitades iguales:
 *
 *  · PRINCIPAL (741px a 1440) — lo del ATLETA y su plan: el acceso a «Mi
 *    perfil» y la tarjeta de intervals.icu, que es la que decide si el
 *    entreno llega o no al reloj. Es la única pieza con estado, fechas,
 *    botones y avisos: la que de verdad necesita ancho.
 *  · ACOMPAÑANTE (371px a 1440) — lo de la APP: instalar la PWA, los avisos
 *    push y el atajo a Strava. Tres piezas cortas que en 371px se leen igual
 *    de bien que en el móvil, y que sacadas de la columna principal dejan de
 *    empujar la tarjeta de intervals.icu 600px hacia abajo.
 *
 * `<Deck>` quedaba descartado por dos motivos, uno de doctrina y otro medido:
 * su documentación lo reserva para «tarjetas IGUALES» y estas cinco piezas
 * van de una fila de 72px a una tarjeta de ~350px; y su hueco en móvil son
 * 12px mientras esta pantalla usa `gap-6` (24px), así que barajarla habría
 * movido el móvil, que es justo lo que el contrato prohíbe.
 *
 * EL ORDEN DEL DOM NO CAMBIA, y eso no es casualidad sino la restricción que
 * eligió el reparto: `<MainAside>` apila la principal PRIMERA por debajo de
 * 1024px, así que en móvil se sigue leyendo Mi perfil → intervals.icu →
 * instalar → avisos → Más opciones, exactamente como antes. Lo único que
 * había que devolver es el hueco entre la última pieza de una columna y la
 * primera de la otra: `<MainAside>` separa 12px en móvil y 16px en tablet, y
 * aquí toca 24px. De ahí el `mt-3 sm:mt-2 lg:mt-0` del acompañante — 12+12 y
 * 16+8 dan los 24px de siempre, y en escritorio se apaga porque ya no hay
 * nada encima.
 */
export default async function AjustesPage() {
  // Puerta de sesión coherente con el resto de la app (redirige si procede).
  await requireAthlete();
  const intervalsIcu = await getIntervalsIcuStatus();

  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Settings
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Ajustes
          </h1>
          {/* 60ch (`--layout-measure-desc`), el mismo tope que la descripción
              de `/objetivos` y `/perfil`, para que las tres cabeceras de la app
              se corten por el mismo sitio. En `sm:` porque a 390px el texto ya
              solo dispone de 358px y ahí no muerde. */}
          <p className="text-sm text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
            Preferencias y conexiones de tu cuenta.
          </p>
        </div>
      </header>

      <MainAside
        aside={
          /* Lo de la APP. El `mt-3 sm:mt-2 lg:mt-0` devuelve los 24px que este
             boque tenía con el `gap-6` de la columna única: `<MainAside>`
             separa 12px en móvil y 16px en tablet, y en escritorio ya no hay
             nada encima porque esto pasa a ser la segunda columna. */
          <div className="mt-3 flex flex-col gap-6 sm:mt-2 lg:mt-0">
            {/* Va justo antes del opt-in: en iOS los avisos push SOLO funcionan
                con la app instalada, así que este es el paso previo. Si ya está
                instalada, la tarjeta no se renderiza. */}
            <InstallCard />
            <NotificationOptIn />

            {/* Accesos rápidos a pantallas sin pestaña propia en el nuevo marco */}
            <section>
              <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                Más opciones
              </h2>
              <div className="flex flex-col gap-2">
                {/* «Mi semana» y «Zonas» ya no cuelgan de aquí: viven en /perfil,
                    que además dice cuáles están a medias. Duplicar el acceso solo
                    haría más difícil saber cuál es el sitio bueno. */}
                <Link
                  href="/strava"
                  className="flex items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)]"
                >
                  <Activity className="size-4 shrink-0 text-[color:var(--color-strava)]" aria-hidden />
                  Strava
                </Link>
              </div>
            </section>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          {/* Lo del ATLETA va arriba y agrupado; lo de abajo es de la APP.
              Antes estaban mezclados y por eso el perfil parecía disperso. */}
          <Link
            href="/perfil"
            className="flex items-center gap-3 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 transition-colors hover:border-[color:var(--color-fg-subtle)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <UserRound className="size-4.5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-[color:var(--color-fg)]">Mi perfil</span>
              <span className="text-xs text-[color:var(--color-fg-muted)]">
                Tu semana, tus umbrales y tus carreras
              </span>
            </span>
            {/* EL CHEVRON HUÉRFANO, que es un defecto de ancho y no de estilo.

                `ml-auto` lo empuja al borde derecho de la fila. En el móvil eso
                son ~60px desde el final del texto y el gesto se lee: el dedo va
                al mismo sitio donde acaba lo que ha leído. A 672px ya eran
                ~600px, y en la columna principal de `<MainAside>` (741px a
                1440) serían ~670: una flecha sola, a un palmo largo de aquello
                a lo que apunta.

                Desde 640px el `ml-auto` se apaga y el chevron vuelve a pegarse
                al texto. La fila SIGUE siendo de ancho completo y clicable
                entera —no se recorta la diana, que sería el remedio peor que la
                enfermedad—; lo que se recupera es que el signo esté donde está
                la información. Por debajo de 640 no se toca nada. */}
            <ChevronRight
              className="ml-auto size-4 shrink-0 text-[color:var(--color-fg-subtle)] sm:ml-0"
              aria-hidden
            />
          </Link>

          <IntervalsIcuStatusCard
            configured={intervalsIcu.configured}
            icuAthleteId={intervalsIcu.icuAthleteId}
            hasToken={intervalsIcu.hasToken}
            conectadas={intervalsIcu.estado?.conectadas ?? null}
            llegaAlDispositivo={intervalsIcu.estado?.llegaAlDispositivo ?? false}
            platformsCheckedAt={intervalsIcu.platformsCheckedAt}
            oauthDisponible={icuOAuthDisponible()}
          />
        </div>
      </MainAside>
    </Page>
  );
}
