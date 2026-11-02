import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ChevronRight,
  CloudSun,
  Download,
  LogOut,
  MapPin,
  Plug,
  Target,
  Trash2,
} from "lucide-react";

import { logoutAction } from "@/app/(auth)/actions";
import { Badge } from "@/components/ui/badge";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";
import { MainAside, Page } from "@/components/layout/layouts";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { VerTutorial } from "@/components/bienvenida/ver-tutorial";
import { TUTORIAL_ACTIVO } from "@/components/bienvenida/tutorial-estado";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import { mandaElGrupo, leerPertenenciaAGrupo, type PertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { ETIQUETA_ESTADO, estadoDeServicios } from "@/lib/integraciones/pasos";
import { VERSION_APP } from "@/lib/pwa/version";
import { cn } from "@/lib/utils";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { IR_AL_DETALLE, Pantalla } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * «Ajustes» — la quinta pestaña del móvil y el pie de la barra lateral.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * PERFIL + AJUSTES = UNA PANTALLA (28-oct-2026)
 * ─────────────────────────────────────────────────────────────────────────
 * Decisión del dueño con el rebranding de Nexo: la pestaña «Perfil» pasa a
 * llamarse «Ajustes» y lo que tenía Perfil viene aquí. Hasta ese día había dos
 * pantallas que se enlazaban la una a la otra:
 *  · `/perfil` — el ESTADO de lo que el atleta aporta al plan (disponibilidad,
 *    umbrales, objetivos; lo que falta, en ámbar) y las puertas a «Dónde
 *    entrenar», Integraciones y Ajustes.
 *  · `/ajustes` — una fila a «Mi perfil», Disponibilidad (repetida),
 *    Integraciones (repetida), «Descargar app», los avisos push, Actividades,
 *    el tutorial y cerrar sesión.
 * Ahora es una sola, sin filas repetidas: arriba «Tu plan» (las tres fichas con
 * estado de Perfil), luego la cuenta (Dónde entrenar, Integraciones con su
 * estado, Descargar app) con los avisos al lado, y «Más opciones» al pie.
 * `/perfil` redirige aquí (`next.config.ts`) y las subpantallas que volvían a
 * «‹ Mi perfil» vuelven a «‹ Ajustes» (`components/layout/volver-a-ajustes.tsx`).
 *
 * El reparto en columnas de escritorio (`<MainAside>`, los avisos en la
 * estrecha y «Más opciones» de ancho completo debajo) es el que ya tenía
 * Ajustes y se razonó, medido, el 27-ago: la columna que acompaña no puede
 * pesar más que la principal, y en móvil el orden del DOM es el de lectura.
 * Las listas agrupadas se quedan a 2/3 del lienzo en escritorio para no
 * estirar una fila de una línea a 1136px.
 */

/** Lee una columna de `athletes`; `campo` es una clave real de la fila. */
function leer<T>(athlete: Athlete, campo: keyof Athlete, porDefecto: T): T {
  const valor: unknown = athlete[campo];
  return (valor ?? porDefecto) as T;
}

/**
 * `resumen` es el DATO, siempre en gris; `falta`, el chip ámbar corto que dice
 * lo que le queda por decir. Sin `falta`, la ficha está completa (no lleva
 * marca de «hecho»: como en Integraciones, lo completo no se celebra).
 */
type Estado = { completo: boolean; resumen: string; falta?: string };

/** Lo que dice una tarjeta cuando su consulta falla. */
const NO_COMPROBADO: Estado = {
  completo: false,
  resumen: "No se ha podido comprobar. Recarga la página.",
};

function Tarjeta({
  href,
  icono: Icono,
  titulo,
  estado,
}: {
  href: string;
  icono: ComponenteIcono;
  titulo: string;
  estado: Estado;
}) {
  return (
    <Link
      href={href}
      transitionTypes={IR_AL_DETALLE}
      className="flex min-h-12 items-center gap-3 px-4 py-3 pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
    >
      <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
        <Icono className="size-[18px]" aria-hidden />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* El chip va en la fila del título, pegado a la derecha (antes del
            chevron) cuando cabe y debajo del título cuando no: en una fila
            aparte junto al chevron le robaba el ancho al dato en el móvil y
            «Zonas y umbrales» partía en dos líneas. */}
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">
            {titulo}
          </span>
          {estado.falta ? <Badge tone="warning">{estado.falta}</Badge> : null}
        </span>
        <span className="text-[length:var(--fs-2)] leading-relaxed text-[color:var(--color-fg-muted)]">
          {estado.resumen}
        </span>
      </span>

      <ChevronRight
        className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
    </Link>
  );
}

/* ── Los tres estados ────────────────────────────────────────────────────── */

const DIA_CORTO = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

function estadoSemana(athlete: Athlete, pertenencia: PertenenciaAGrupo): Estado {
  // De grupo: sus días y horas los marca el grupo; no es un hueco suyo.
  if (mandaElGrupo(pertenencia)) {
    return { completo: true, resumen: `Días y horas de tu grupo «${pertenencia.grupo}»` };
  }
  const horas = leer<number | null>(athlete, "weekly_hours_target", null);
  const dias = leer<number[]>(athlete, "available_days", []);

  // Sin horas el sembrador asume 7 h de principiante: es el hueco más caro.
  if (typeof horas !== "number" || horas <= 0) {
    return { completo: false, resumen: "Sin horas ni días", falta: "Faltan tus horas" };
  }

  const listaDias =
    dias.length === 0 || dias.length === 7
      ? "todos los días"
      : dias.map((d) => DIA_CORTO[d]).join(", ");

  // Coma decimal: «9.5 h» se lee a inglés en una app que habla español.
  const horasTexto = String(horas).replace(".", ",");
  return { completo: true, resumen: `${horasTexto} h · ${listaDias}` };
}

function estadoUmbrales(f: Record<string, number | null> | null): Estado {
  if (!f) return { completo: false, resumen: "Sin umbrales", falta: "Faltan umbrales" };

  const puestos: string[] = [];
  const faltan: string[] = [];

  const marcar = (valor: number | null | undefined, texto: string, formato: string) => {
    if (typeof valor === "number" && valor > 0) puestos.push(formato);
    else faltan.push(texto);
  };

  const ritmo = f.threshold_pace_s_per_km;
  marcar(
    ritmo,
    "ritmo de carrera",
    ritmo ? `carrera ${Math.floor(ritmo / 60)}'${String(ritmo % 60).padStart(2, "0")}"` : "",
  );
  marcar(f.ftp_watts, "FTP", `FTP ${f.ftp_watts} W`);
  const css = f.css_swim_s_per_100m;
  marcar(
    css,
    "ritmo de nado",
    css ? `nado ${Math.floor(css / 60)}'${String(css % 60).padStart(2, "0")}"` : "",
  );
  marcar(f.threshold_hr, "pulso de umbral", `umbral ${f.threshold_hr} ppm`);

  if (faltan.length === 0) return { completo: true, resumen: puestos.join(" · ") };

  return {
    completo: false,
    resumen: puestos.length > 0 ? puestos.join(" · ") : "Sin umbrales",
    falta: faltan.length === 1 ? `Falta ${faltan[0]}` : `Faltan ${faltan.length} umbrales`,
  };
}

function estadoObjetivos(
  eventos: Array<{ distance: string | null; priority: string }>,
): Estado {
  if (eventos.length === 0) {
    return { completo: false, resumen: "Ninguna carrera apuntada", falta: "Falta tu carrera" };
  }

  const sinDistancia = eventos.filter((e) => !e.distance).length;
  const cuantas = `${eventos.length} ${eventos.length === 1 ? "carrera" : "carreras"}`;

  // Sin distancia el plan usa la plantilla de zonas genérica, sin avisar.
  if (sinDistancia > 0) {
    return {
      completo: false,
      resumen: cuantas,
      falta: sinDistancia === 1 ? "Falta una distancia" : `Faltan ${sinDistancia} distancias`,
    };
  }

  return { completo: true, resumen: `${cuantas}, con su distancia` };
}

/** «Alcobendas · 3 sitios» · «Sin guardar»: lo que dice la fila del tiempo. */
function detalleDeSitios({ sitios, fallo }: Awaited<ReturnType<typeof leerMisSitios>>): string {
  if (fallo) return "No se ha podido comprobar";
  if (sitios.length === 0) return "Sin guardar";
  return sitios.length === 1 ? sitios[0].nombre : `${sitios[0].nombre} · ${sitios.length} sitios`;
}

/** Una fila sin estado que vigilar: icono, título, detalle opcional y chevron. */
function FilaDeAjustes({
  href,
  icono: Icono,
  titulo,
  detalle,
  tour,
}: {
  href: string;
  icono: ComponenteIcono;
  titulo: string;
  detalle?: string;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
}) {
  return (
    <Link
      href={href}
      transitionTypes={IR_AL_DETALLE}
      data-tour={tour}
      className="flex min-h-12 items-center gap-3 px-4 py-3 pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
    >
      <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
        <Icono className="size-[18px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">{titulo}</span>
        {detalle && (
          <span className="text-[length:var(--fs-2)] leading-relaxed text-[color:var(--color-fg-muted)]">{detalle}</span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
    </Link>
  );
}

/** El bloque de lista agrupada: una tarjeta (radio 10, borde, sin sombra) con filas separadas por un filete. */
const LISTA =
  "overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]";
/** En escritorio, a 2/3 del lienzo (menos medio hueco), alineada con la columna principal de `<MainAside>`. */
const A_DOS_TERCIOS = "lg:max-w-[calc((100%-16px)*2/3)]";
/** El título de cada grupo: 14/600 en tinta, sin mayúsculas de adorno. */
const ROTULO = "mb-2 px-1 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]";

export default async function AjustesPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador) y su FC:
  // el resumen tiene que decir lo mismo que /zonas.
  const [vigentes, eventos, pertenencia, { entrada }] = await Promise.all([
    getUmbralesVigentes(
      supabase,
      athlete.id,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
    ),
    fetchMyGoalEvents(supabase, athlete.id, { futureOnly: true, todayIso: todayIso() }),
    leerPertenenciaAGrupo(supabase, athlete.id),
    leerIntegraciones(),
  ]);
  // Sin los «Ya lo he hecho» del navegador: aquí solo cuenta lo detectado.
  const estados = estadoDeServicios({ ...entrada, marcados: new Set() });

  // Sin saber su grupo, no se le marca nada como hueco.
  const semana = pertenencia.desconocida ? NO_COMPROBADO : estadoSemana(athlete, pertenencia);
  // Un fallo de lectura no es «sin ningún umbral» ni «ninguna carrera
  // apuntada»: la tarjeta dice que no se ha podido comprobar.
  const umbrales = vigentes
    ? estadoUmbrales({
        ftp_watts: vigentes.ftpWatts,
        threshold_hr: vigentes.thresholdHr,
        threshold_pace_s_per_km: vigentes.thresholdPaceSPerKm,
        css_swim_s_per_100m: vigentes.cssSwimSPer100m,
      })
    : NO_COMPROBADO;
  const objetivos = eventos === null ? NO_COMPROBADO : estadoObjetivos(eventos);

  // Lo no comprobado no cuenta como hueco: no se sabe si falta.
  const huecos = [semana, umbrales, objetivos].filter(
    (e) => !e.completo && e !== NO_COMPROBADO,
  ).length;

  return (
    <Pantalla entrada="escalonada">
      <Page>
        <EntradaEscalonada className="contents">
          <header className="mb-6">
            <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
              Ajustes
            </h1>
            {/* 60ch (`--layout-measure-desc`): la frase más larga son 42
                caracteres, pero el tope es barato y entra en `sm:`. */}
            <p className="mt-1.5 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
              {huecos === 0
                ? "Tu entrenador lo tiene todo."
                : huecos === 1
                  ? "Falta una cosa por decirle a tu entrenador."
                  : `Faltan ${huecos} cosas por decirle a tu entrenador.`}
            </p>
          </header>

          {/* TU PLAN — las tres fichas con estado que eran «Mi perfil». */}
          <section aria-labelledby="ajustes-tu-plan">
            <h2 id="ajustes-tu-plan" className={ROTULO}>
              Tu plan
            </h2>
            <div data-tour="ajustes-plan" className={cn(LISTA, A_DOS_TERCIOS)}>
              <Tarjeta
                href="/ajustes/disponibilidad"
                icono={iconoNexo("calendario")}
                titulo="Disponibilidad"
                estado={semana}
              />
              <Tarjeta href="/zonas" icono={Activity} titulo="Zonas y umbrales" estado={umbrales} />
              <Tarjeta href="/objetivos" icono={Target} titulo="Objetivos" estado={objetivos} />
            </div>
          </section>

          <section className="mt-8" aria-labelledby="ajustes-cuenta">
            <h2 id="ajustes-cuenta" className={ROTULO}>
              Cuenta
            </h2>
            <MainAside
              aside={
                /* Los avisos push. El `mt-3 sm:mt-2 lg:mt-0` devuelve los 24px de
                   separación en móvil y tablet (`<MainAside>` separa 12/16px) y se
                   apaga en escritorio, donde pasa a ser la segunda columna. */
                <div className="mt-3 sm:mt-2 lg:mt-0">
                  <NotificationOptIn />
                </div>
              }
            >
              {/* El filete va con `[&>*+*]:border-t` y no con `divide-y`: la fila
                  de «Descargar app» desaparece con la app instalada. */}
              <div className={LISTA}>
                <FilaDeAjustes
                  href="/donde-entrenar"
                  tour="ajustes-donde-entrenar"
                  icono={MapPin}
                  titulo="Dónde entrenar"
                  detalle="Rutas, tramos, piscinas y pistas"
                />
                {/* La localidad del tiempo de sus sesiones (components/meteo). */}
                <FilaDeAjustes
                  href="/ajustes/tiempo"
                  icono={CloudSun}
                  titulo="Tus sitios para el tiempo"
                  detalle={detalleDeSitios(await leerMisSitios())}
                />
                <FilaDeAjustes
                  href="/integraciones"
                  tour="ajustes-integraciones"
                  icono={Plug}
                  titulo="Integraciones"
                  detalle={`Tu reloj · intervals.icu: ${ETIQUETA_ESTADO[estados.intervals].toLowerCase()}`}
                />
                {/* Justo antes de los avisos (lo siguiente en el orden de lectura
                    del móvil): en iOS los avisos push SOLO funcionan con la app
                    instalada. Si ya lo está, no se renderiza. */}
                <DescargarApp variante="fila" />
              </div>
            </MainAside>
          </section>

          {/* TUS DATOS — sus derechos RGPD: llevárselos (`app/api/mis-datos`) y
              borrarse (`/ajustes/borrar-cuenta`, con la confirmación fuerte). */}
          <section className="mt-6" aria-labelledby="ajustes-datos">
            <h2 id="ajustes-datos" className={ROTULO}>
              Tus datos
            </h2>
            <div className={cn(LISTA, A_DOS_TERCIOS)}>
              {/* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */}
              <a
                href="/api/mis-datos"
                download
                className="flex min-h-12 items-center gap-3 px-4 py-3 pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
              >
                <Download className="size-[18px] shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
                <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">Descargar mis datos</span>
              </a>
              <Link
                href="/ajustes/borrar-cuenta"
                transitionTypes={IR_AL_DETALLE}
                className="flex min-h-12 items-center gap-3 px-4 py-3 text-[length:var(--fs-4)] font-medium text-[color:var(--color-danger-text)] pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
              >
                <Trash2 className="size-[18px] shrink-0" aria-hidden />
                <span className="flex-1">Borrar mi cuenta</span>
                <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
              </Link>
            </div>
          </section>

          <section className="mt-6" aria-labelledby="ajustes-mas">
            <h2 id="ajustes-mas" className={ROTULO}>
              Más opciones
            </h2>
            <div className={cn(LISTA, A_DOS_TERCIOS)}>
              <FilaDeAjustes href="/actividades" icono={Activity} titulo="Actividades" />
              {/* Vuelve a abrir la bienvenida del primer día (components/bienvenida). */}
              {TUTORIAL_ACTIVO ? <VerTutorial /> : null}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-[length:var(--fs-4)] font-medium text-[color:var(--color-danger-text)] pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
                >
                  <LogOut className="size-[18px] shrink-0" aria-hidden />
                  Cerrar sesión
                </button>
              </form>
            </div>
          </section>

          {/* La versión desplegada (sha corto), para comprobar que se ha actualizado sola. */}
          <p className="mt-8 text-center text-[length:var(--fs-1)] text-[color:var(--color-fg-subtle)]">
            Versión {VERSION_APP}
          </p>
        </EntradaEscalonada>
      </Page>
    </Pantalla>
  );
}
