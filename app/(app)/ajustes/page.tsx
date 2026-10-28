import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ChevronRight, LogOut, Plug, UserRound } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { logoutAction } from "@/app/(auth)/actions";

import { MainAside, Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { ETIQUETA_ESTADO, estadoDeServicios } from "@/lib/integraciones/pasos";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { VERSION_APP } from "@/lib/pwa/version";
import { VolverAlPerfil } from "@/components/layout/volver-al-perfil";
import { VerTutorial } from "@/components/bienvenida/ver-tutorial";
import { TUTORIAL_ACTIVO } from "@/components/bienvenida/tutorial-estado";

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
      <VolverAlPerfil />
      <header className="mb-6">
        <h1 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
          Ajustes
        </h1>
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
        {/* LISTA AGRUPADA (rediseño premium, 25-oct). Hasta ahora eran tres
            tarjetas sueltas, cada una con borde, fondo y su icono dentro de un
            cuadradito violeta: el patrón «todo es una tarjeta» que hacía la
            app indistinguible de cualquier plantilla. Ahora es UN bloque con
            filas separadas por un filete, como los Ajustes de iOS o de Linear:
            menos cajas, la misma diana (cada fila sigue siendo un enlace de
            ancho completo y ≥56px de alto).

            El filete va con `[&>*+*]:border-t` y no con `divide-y`: la fila
            de «Descargar app» desaparece con la app instalada, y con
            `divide-y` la última fila visible arrastraría un borde inferior
            pegado al del bloque. */}
        <div className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]">
          <FilaDeAjustes
            href="/perfil"
            icono={<UserRound className="size-[18px]" aria-hidden />}
            titulo="Mi perfil"
            detalle="Tu semana, tus umbrales y tus carreras"
          />
          <FilaDeAjustes
            href="/ajustes/disponibilidad"
            icono={<Icon name="calendario" className="size-[18px]" aria-hidden />}
            titulo="Disponibilidad"
            detalle="Días, horas y material para entrenar"
          />
          <FilaDeAjustes
            href="/integraciones"
            icono={<Plug className="size-[18px]" aria-hidden />}
            titulo="Integraciones"
            detalle={`intervals.icu: ${ETIQUETA_ESTADO[estados.intervals].toLowerCase()}`}
          />
          {/* Va justo antes del opt-in de avisos —el primer bloque de la
              columna de al lado, y por tanto el siguiente en el orden de
              lectura del móvil— porque en iOS los avisos push SOLO funcionan
              con la app instalada: éste es el paso previo. Si ya está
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

          Es la misma lista agrupada que la de arriba y, en escritorio, con
          el mismo ancho que la columna principal (2/3 menos medio hueco),
          para que los dos bloques caigan alineados en vez de estirarse a
          los 1136px del lienzo. */}
      <section className="mt-6">
        <h2 className="mb-2 px-1 text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-fg-subtle)]">
          Más opciones
        </h2>
        <div className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)] lg:max-w-[calc((100%-16px)*2/3)]">
          {/* «Mi semana» y «Zonas» ya no cuelgan de aquí: viven en /perfil, que
              además dice cuáles están a medias. */}
          <FilaDeAjustes
            href="/actividades"
            icono={<Activity className="size-[18px]" aria-hidden />}
            titulo="Actividades"
          />
          {/* Vuelve a abrir la bienvenida del primer día (components/bienvenida). */}
          {TUTORIAL_ACTIVO ? <VerTutorial /> : null}
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-[length:var(--fs-4)] font-medium text-[color:var(--color-danger-text)] transition-colors hover:bg-[color:var(--color-surface-2)]"
            >
              <LogOut className="size-[18px] shrink-0" aria-hidden />
              Cerrar sesión
            </button>
          </form>
        </div>
      </section>

      {/* La versión desplegada (sha corto), para comprobar que se ha actualizado sola. */}
      <p className="mt-8 text-center text-[length:var(--fs-1)] tabular-nums text-[color:var(--color-fg-subtle)]">
        Versión {VERSION_APP}
      </p>
    </Page>
  );
}

/**
 * Una fila de la lista agrupada: icono en tinta apagada (sin cuadradito de
 * color), título, detalle opcional y chevron. Toda la fila es el enlace.
 */
function FilaDeAjustes({
  href,
  icono,
  titulo,
  detalle,
}: {
  href: string;
  icono: React.ReactNode;
  titulo: string;
  detalle?: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-12 items-center gap-3 px-4 py-3 transition-colors hover:bg-[color:var(--color-surface-2)]"
    >
      <span className="shrink-0 text-[color:var(--color-fg-subtle)]">{icono}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">{titulo}</span>
        {detalle && (
          <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">{detalle}</span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
    </Link>
  );
}
