import type { Metadata } from "next";
import { Activity, CircleHelp, CloudSun, Download, FileText, Lightbulb, LogOut, MapPin, Plug, Route, ShieldCheck, Target, Trash2 } from "lucide-react";

import { logoutAction } from "@/app/(auth)/actions";
import { iconoNexo } from "@/components/ui/icon";
import { MainAside, Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import s from "@/components/cuenta/ajustes.module.css";
import {
  CLASE_FILA,
  FilaDeAjustes,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
} from "@/components/cuenta/lista-de-ajustes";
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
import { TEXTOS_DEL_RELOJ } from "@/lib/intervals-icu/textos-del-reloj";
import { ETIQUETA_ESTADO, estadoDeServicios } from "@/lib/integraciones/pasos";
import { VERSION_APP } from "@/lib/pwa/version";
import { cn } from "@/lib/utils";
import { MARCA_POR_DEFECTO, marca } from "@/marcas";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { leerMisConsentimientosDeLaPeticion, type LecturaDeConsentimientos } from "@/lib/consentimientos/mis-consentimientos";
import { Pantalla } from "@/components/layout/transiciones";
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
 *
 * Con Amanecer (2-nov-2026): el cielo corto con «Ajustes» en grande, y cada
 * grupo en una tarjeta de vidrio (`components/cuenta/lista-de-ajustes.tsx`).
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

/** «IA: no» · «Todo dado» · lo que dice la fila de Privacidad y consentimientos. */
function detalleDePermisos(l: LecturaDeConsentimientos): string {
  if (!l.ok) return "Términos, salud e IA";
  const salud = l.estado.salud?.otorgado ? "Salud: sí" : "Salud: no";
  const ia = l.estado.ia_salud?.otorgado ? "IA: sí" : "IA: no";
  return `${salud} · ${ia}`;
}

/** En escritorio, a 2/3 del lienzo (menos medio hueco), alineada con la columna principal de `<MainAside>`. */
const A_DOS_TERCIOS = "lg:max-w-[calc((100%-16px)*2/3)]";

export default async function AjustesPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador) y su FC:
  // el resumen tiene que decir lo mismo que /zonas.
  // Todo a la vez (sus sitios también: antes se esperaban DESPUÉS, en medio del JSX).
  const [vigentes, eventos, pertenencia, { entrada, reloj }, permisos, sitios] = await Promise.all([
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
    // La misma lectura que ya hizo el layout (`React.cache`): no se repite.
    leerMisConsentimientosDeLaPeticion(athlete.id),
    leerMisSitios(),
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
  const comprobadoTodo = [semana, umbrales, objetivos].every((e) => e !== NO_COMPROBADO);

  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page className={s.paginaConCabecera}>
          <EntradaEscalonada className="contents">
            {/* La cabecera grande de iOS, la de Hoy, Calendario y Grupo
                (23-dic-2026), con el mismo título y la misma línea debajo. */}
            <CabeceraGrande
              titulo="Ajustes"
              className={s.cabeceraGrande}
              /* Sin huecos, qué tiene ya tu entrenador, dicho con todas las
                 letras (21-dic-2026: «Tu entrenador lo tiene todo» no se
                 entendía). Si algo no se pudo comprobar, no se afirma nada. */
              subtitulo={
                huecos === 0
                  ? comprobadoTodo
                    ? "Tu entrenador ya tiene tu disponibilidad, tus zonas y tus objetivos."
                    : undefined
                  : huecos === 1
                    ? "Falta una cosa por decirle a tu entrenador."
                    : `Faltan ${huecos} cosas por decirle a tu entrenador.`
              }
            />

            <GruposDeAjustes>
              {/* TU PLAN — las tres fichas con estado que eran «Mi perfil». */}
              <GrupoDeAjustes id="ajustes-tu-plan" titulo="Tu plan" tour="ajustes-plan" className={A_DOS_TERCIOS}>
                <FilaDeAjustes
                  href="/ajustes/disponibilidad"
                  icono={iconoNexo("calendario")}
                  titulo="Disponibilidad"
                  detalle={semana.resumen}
                  falta={semana.falta}
                />
                <FilaDeAjustes
                  href="/zonas"
                  icono={Activity}
                  titulo="Zonas y umbrales"
                  detalle={umbrales.resumen}
                  falta={umbrales.falta}
                />
                {/* Sin carrera apuntada, el alta ya abierta (plan de intuitividad, P4). */}
                <FilaDeAjustes
                  href={eventos !== null && eventos.length === 0 ? "/objetivos?nuevo=1" : "/objetivos"}
                  icono={Target}
                  titulo="Objetivos"
                  detalle={objetivos.resumen}
                  falta={objetivos.falta}
                />
              </GrupoDeAjustes>

              <MainAside
                aside={
                  /* Los avisos push. En móvil y tablet, debajo de la cuenta (el
                     `mt` completa los 24 px de entre grupos: `<MainAside>`
                     separa 12/16); en escritorio, la segunda columna, bajada lo
                     que mide el rótulo de «Cuenta» para alinear las tarjetas.
                     El margen va EN la tarjeta: sin avisos configurados no
                     sale nada, y la columna vacía no deja hueco. */
                  <NotificationOptIn className="mt-3 sm:mt-2 lg:mt-[22px]" />
                }
              >
                {/* La fila de «Descargar app» desaparece con la app instalada:
                    el filete entre filas lo pone la lista con `* + *`. */}
                <GrupoDeAjustes id="ajustes-cuenta" titulo="Cuenta">
                  {/* Primera (plan de intuitividad, P9): en iOS los avisos push
                      SOLO funcionan con la app instalada. Si ya lo está, no se
                      renderiza. */}
                  <DescargarApp variante="fila" />
                  {/* Qué comparte con su grupo (la hoja de consentimiento de /grupo). */}
                  {pertenencia.grupo ? (
                    <FilaDeAjustes
                      href="/grupo?ajustes=1"
                      icono={iconoNexo("grupo")}
                      titulo="Tu grupo"
                      detalle={`Qué compartes con ${pertenencia.grupo}`}
                    />
                  ) : null}
                  <FilaDeAjustes
                    href="/donde-entrenar"
                    tour="ajustes-donde-entrenar"
                    icono={MapPin}
                    titulo="Dónde entrenar"
                    detalle="Rutas, tramos, piscinas y pistas"
                  />
                  {/* Sus rutas guardadas y el tiempo por el camino (18-nov-2026). */}
                  <FilaDeAjustes href="/rutas" icono={Route} titulo="Mis rutas" detalle="Con el tiempo por el camino" />
                  {/* La localidad del tiempo de sus sesiones (components/meteo). */}
                  <FilaDeAjustes
                    href="/ajustes/tiempo"
                    icono={CloudSun}
                    titulo="Tus sitios para el tiempo"
                    detalle={detalleDeSitios(sitios)}
                  />
                  <FilaDeAjustes
                    href="/integraciones"
                    tour="ajustes-integraciones"
                    icono={Plug}
                    titulo="Integraciones"
                    // Las marcas que conoce, no la del puente (plan de intuitividad, P8).
                    // Sin reloj automático, nunca «conectado»: un enlace de antes
                    // del 20-dic sin token no trae nada (lib/intervals-icu/reloj-automatico.ts).
                    detalle={
                      reloj.automatico
                        ? `${TEXTOS_DEL_RELOJ.automatico.filaDeAjustes} · ${ETIQUETA_ESTADO[estados.intervals].toLowerCase()}`
                        : reloj.conectable
                          ? `${TEXTOS_DEL_RELOJ.automatico.filaDeAjustes} · ${ETIQUETA_ESTADO.no.toLowerCase()}`
                          : TEXTOS_DEL_RELOJ.aMano.filaDeAjustes
                    }
                  />
                </GrupoDeAjustes>
              </MainAside>

              {/* AYUDA — la guía de cada pantalla (`/ayuda`) y el recorrido de
                  bienvenida, juntos y antes de los datos: es lo que busca quien
                  empieza (plan de intuitividad, P1). */}
              <GrupoDeAjustes id="ajustes-ayuda" titulo="Ayuda" className={A_DOS_TERCIOS}>
                <FilaDeAjustes
                  href="/ayuda"
                  icono={CircleHelp}
                  titulo="Guía de Nexo"
                  detalle="Cada pantalla y cada palabra, en llano"
                />
                {/* Vuelve a abrir la bienvenida del primer día (components/bienvenida). */}
                {TUTORIAL_ACTIVO ? <VerTutorial /> : null}
              </GrupoDeAjustes>

              {/* TUS DATOS — sus derechos RGPD: llevárselos (`app/api/mis-datos`)
                  y borrarse (`/ajustes/borrar-cuenta`, con la confirmación fuerte). */}
              <GrupoDeAjustes id="ajustes-datos" titulo="Tus datos" className={A_DOS_TERCIOS}>
                {/* Sus permisos: ver, dar y retirar (auditoría 10-nov, R-01/R-08). */}
                <FilaDeAjustes
                  href="/ajustes/privacidad"
                  icono={ShieldCheck}
                  titulo="Privacidad y consentimientos"
                  detalle={detalleDePermisos(permisos)}
                />
                {/* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */}
                <a href="/api/mis-datos" download className={CLASE_FILA}>
                  <Download className={cn(f.icono, "size-5")} aria-hidden />
                  <span className={cn(f.texto, f.titulo)}>Descargar mis datos</span>
                </a>
                <FilaDeAjustes href="/ajustes/borrar-cuenta" icono={Trash2} titulo="Borrar mi cuenta" peligro />
              </GrupoDeAjustes>

              {/* Los textos legales, siempre a mano (R-08). Páginas públicas. */}
              <GrupoDeAjustes id="ajustes-legal" titulo="Legal" className={A_DOS_TERCIOS}>
                <FilaDeAjustes href="/privacidad" icono={ShieldCheck} titulo="Política de privacidad" />
                <FilaDeAjustes href="/terminos" icono={FileText} titulo="Términos de uso" />
              </GrupoDeAjustes>

              <GrupoDeAjustes id="ajustes-mas" titulo="Más opciones" className={A_DOS_TERCIOS}>
                <FilaDeAjustes href="/actividades" icono={Activity} titulo="Actividades" />
                {/* TEMPORAL («Mandar una mejora»): se quita con QUITAR-SUGERENCIAS.md. */}
                <FilaDeAjustes href="/ajustes/mejora" icono={Lightbulb} titulo="Mandar una mejora" detalle="Un fallo o una idea" />
                <form action={logoutAction}>
                  <button type="submit" className={cn(CLASE_FILA, f.peligro, "cursor-pointer")}>
                    <LogOut className={cn(f.icono, "size-5")} aria-hidden />
                    <span className={cn(f.texto, f.titulo)}>Cerrar sesión</span>
                  </button>
                </form>
              </GrupoDeAjustes>
            </GruposDeAjustes>

            {/* «by Nexo» al final de Ajustes en el móvil (el usuario, 20-dic-2026);
                en ordenador va al pie de la barra lateral. */}
            {marca.id !== MARCA_POR_DEFECTO ? (
              <p className="mt-8 text-center text-[length:var(--fs-2)] font-semibold text-[color:var(--color-fg-subtle)] lg:hidden">
                {marca.nombre} · by Nexo
              </p>
            ) : null}

            {/* La versión desplegada (sha corto), para comprobar que se ha actualizado sola. */}
            <p className="mt-8 text-center text-[length:var(--fs-1)] text-[color:var(--color-fg-subtle)]">
              Versión {VERSION_APP}
            </p>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
