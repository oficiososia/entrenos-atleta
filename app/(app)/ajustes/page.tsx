import type { Metadata } from "next";
import Link from "next/link";
import { Activity, CalendarRange, ChevronRight, LogOut, Plug, Settings, UserRound } from "lucide-react";

import { logoutAction } from "@/app/(auth)/actions";

import { MainAside, Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { ETIQUETA_ESTADO, estadoDeServicios } from "@/lib/integraciones/pasos";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { VERSION_APP } from "@/lib/pwa/version";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * Ajustes del atleta: la entrada a «Integraciones» (intervals.icu; el
 * asistente vive en `/integraciones` desde el 24-oct), «Descargar app» y el opt-in de avisos push (M5) — el hogar natural de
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
 * enlace («Mi perfil», «Actividades») estiradas a 672px con un icono de 36px, dos
 * líneas de texto y un chevron `ml-auto` empujado a ~600px de lo que anuncia.
 *
 * La primitiva es `<MainAside>` porque esta pantalla SÍ tiene una pieza que
 * manda y otra que acompaña, y no dos mitades iguales. Lo que cambió el
 * 27-ago es QUÉ va en cada columna, y por qué.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * EL PRIMER REPARTO ESTABA DEL REVÉS. MEDIDO.
 * ─────────────────────────────────────────────────────────────────────────
 * El criterio era temático —«lo del ATLETA» a la izquierda, «lo de la APP» a
 * la derecha— y sonaba bien. En pantalla, a 1440px, salía esto:
 *
 *     columna principal (2fr)     746,66 × 324px
 *     columna acompañante (1fr)   373,34 × 712px
 *
 * O sea: la columna que ACOMPAÑA medía 388px MÁS que la que MANDA, y debajo
 * de la principal quedaba ese vacío de casi 400px mirando al lector. Una
 * pieza que acompaña no puede pesar el doble que la principal; si lo hace, no
 * es la acompañante.
 *
 * Y había un segundo daño, peor porque es de jerarquía y no de hueco:
 * «MÁS OPCIONES» es una sección de PRIMER NIVEL —su `<h2>` está al mismo
 * nivel que los de arriba— y al caer al pie del raíl derecho, justo debajo de
 * la tarjeta de avisos, se leía como una nota al pie de «Avisos». El CONTRATO
 * §2 bis lo llama por su nombre: cambiar la jerarquía reordena la lectura sin
 * permiso.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * EL REPARTO DE AHORA, Y LA RESTRICCIÓN QUE LO DECIDE
 * ─────────────────────────────────────────────────────────────────────────
 *  · PRINCIPAL (746px a 1440) — «Mi perfil», la fila de «Integraciones» (hasta
 *    el 24-oct era la tarjeta entera de intervals.icu, que pasó al asistente de
 *    `/integraciones`) y «Descargar app» (hasta el 25-oct, la tarjeta «Instala
 *    la app» con sus pasos a la vista; ahora es una fila y los pasos van en
 *    una hoja). Las tres son piezas con ESTADO: la de intervals decide si el
 *    entreno llega al reloj, y la de descargar es el paso previo a los avisos.
 *  · ACOMPAÑANTE (373px a 1440) — los avisos push. Una tarjeta corta, con una
 *    frase y un botón, que en 373px se lee igual de bien que en el móvil. Eso
 *    sí es acompañar.
 *  · «MÁS OPCIONES» sale de la columna estrecha y pasa a ser una sección de
 *    ancho completo DEBAJO de las dos columnas, que es lo que su `<h2>` dice
 *    que es.
 *
 * LA RESTRICCIÓN, y explica por qué no hay más combinaciones posibles:
 * `<MainAside>` apila la principal PRIMERA por debajo de 1024px, así que el
 * orden del DOM es «los hijos de la principal, luego los del acompañante». En
 * móvil eso ES el orden de lectura, y el móvil no se toca: tiene que seguir
 * siendo Mi perfil → intervals.icu → instalar → avisos → Más opciones. O sea
 * que la principal solo puede llevarse un PREFIJO de esa secuencia y el
 * acompañante el resto. Mover «Descargar app» a la principal es el único
 * corte que reequilibra las alturas sin reordenar nada; y «Más opciones», que
 * es el último de la fila, es justamente el que puede salirse por abajo sin
 * moverse de sitio.
 *
 * `<Deck>` quedaba descartado por dos motivos, uno de doctrina y otro medido:
 * su documentación lo reserva para «tarjetas IGUALES» y estas cinco piezas
 * van de una fila de 72px a una tarjeta de ~350px; y su hueco en móvil son
 * 12px mientras esta pantalla usa `gap-6` (24px), así que barajarla habría
 * movido el móvil, que es justo lo que el contrato prohíbe.
 *
 * LOS HUECOS, PARA QUE EL MÓVIL NO SE MUEVA NI UN PÍXEL. Toda esta pantalla
 * respira de 24 en 24. `<MainAside>` separa sus dos casillas 12px en móvil y
 * 16px en tablet, de ahí el `mt-3 sm:mt-2 lg:mt-0` del acompañante (12+12 y
 * 16+8 dan los 24 de siempre, y en escritorio se apaga porque ya no hay nada
 * encima). Y la sección de «Más opciones», que antes heredaba sus 24px del
 * `gap-6` del raíl derecho, ahora los pone ella con un `mt-6` que vale igual
 * a los tres anchos.
 */
export default async function AjustesPage() {
  // Puerta de sesión coherente con el resto de la app (redirige si procede).
  await requireAthlete();
  const { entrada } = await leerIntegraciones();
  // Sin los «Ya lo he hecho» del navegador: aquí solo cuenta lo detectado.
  const estados = estadoDeServicios({ ...entrada, marcados: new Set() });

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
          /* LO QUE ACOMPAÑA: los avisos push, y nada más. El `mt-3 sm:mt-2
             lg:mt-0` devuelve los 24px que este bloque tenía cuando la página
             era una columna sola con `gap-6`: `<MainAside>` separa 12px en
             móvil y 16px en tablet, y en escritorio se apaga porque ya no hay
             nada encima —esto pasa a ser la segunda columna. */
          <div className="mt-3 sm:mt-2 lg:mt-0">
            <NotificationOptIn />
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

          <Link
            href="/ajustes/disponibilidad"
            className="flex items-center gap-3 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 transition-colors hover:border-[color:var(--color-fg-subtle)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <CalendarRange className="size-4.5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-[color:var(--color-fg)]">Disponibilidad</span>
              <span className="text-xs text-[color:var(--color-fg-muted)]">
                Días, horas y material para entrenar
              </span>
            </span>
            <ChevronRight
              className="ml-auto size-4 shrink-0 text-[color:var(--color-fg-subtle)] sm:ml-0"
              aria-hidden
            />
          </Link>

          <Link
            href="/integraciones"
            className="flex items-center gap-3 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 transition-colors hover:border-[color:var(--color-fg-subtle)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <Plug className="size-4.5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-[color:var(--color-fg)]">Integraciones</span>
              <span className="text-xs text-[color:var(--color-fg-muted)]">
                intervals.icu: {ETIQUETA_ESTADO[estados.intervals].toLowerCase()}
              </span>
            </span>
            <ChevronRight
              className="ml-auto size-4 shrink-0 text-[color:var(--color-fg-subtle)] sm:ml-0"
              aria-hidden
            />
          </Link>

          {/* Va justo antes del opt-in de avisos —que es el primer bloque de la
              columna de al lado, y por tanto el siguiente en el orden de
              lectura del móvil— porque en iOS los avisos push SOLO funcionan
              con la app instalada: éste es el paso previo. Es una fila como
              las dos de arriba; los pasos de iPhone van en su hoja. Si ya está
              instalada, no se renderiza (components/pwa/descargar-app.tsx). */}
          <DescargarApp variante="fila" />
        </div>
      </MainAside>

      {/* «MÁS OPCIONES», DE NOTA AL PIE A SECCIÓN DE PRIMER NIVEL.

          Vivía dentro del raíl derecho, debajo de la tarjeta de avisos, y ahí
          su `<h2>` no se leía como lo que es: parecía un apéndice de «Avisos».
          Ahora ocupa el ancho entero por debajo de las dos columnas, que es
          donde una sección hermana de las de arriba tiene que estar.

          En móvil NO se mueve: sigue siendo el último bloque de la página, y
          los 24px que la separaban del opt-in por el `gap-6` del raíl los pone
          ahora su propio `mt-6`, que vale igual a los tres anchos.

          La rejilla de los atajos es la auto-regulada de `--layout-grid-min`
          (220px), que el repo reserva justo para esto: piezas de UNA LÍNEA. Sin
          ella, un enlace de una palabra («Actividades») se estiraba a los 1136px del
          lienzo; con ella mide ~209px a 1440 y ~245px en tablet, y si mañana
          cuelgan más atajos se ordenan solos en fila. Entra en `sm:` porque por
          debajo de 640 la columna única del `flex flex-col gap-2` es lo que
          fija la línea base. */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Más opciones
        </h2>
        <div className="flex flex-col gap-2 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(var(--layout-grid-min),1fr))]">
          {/* «Mi semana» y «Zonas» ya no cuelgan de aquí: viven en /perfil, que
              además dice cuáles están a medias. Duplicar el acceso solo haría
              más difícil saber cuál es el sitio bueno. */}
          <Link
            href="/actividades"
            className="flex items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)]"
          >
            <Activity className="size-4 shrink-0 text-[color:var(--color-brand)]" aria-hidden />
            Actividades
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-danger)] transition-colors hover:bg-[color:var(--color-surface-2)]"
            >
              <LogOut className="size-4 shrink-0" aria-hidden />
              Cerrar sesión
            </button>
          </form>
        </div>
      </section>

      {/* La versión desplegada (sha corto), para comprobar que se ha actualizado sola. */}
      <p className="mt-8 text-center font-mono text-xs text-[color:var(--color-fg-subtle)]">
        Versión {VERSION_APP}
      </p>
    </Page>
  );
}
