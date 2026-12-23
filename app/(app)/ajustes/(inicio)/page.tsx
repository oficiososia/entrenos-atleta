import type { Metadata } from "next";
import { Clock, CloudSun, Download, Flag, MapPin, Route, Watch } from "lucide-react";

import { logoutAction } from "@/app/(auth)/actions";
import { SimboloDeMarca } from "@/components/brand/logo-de-marca";
import { iconoNexo } from "@/components/ui/icon";
import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import s from "@/components/cuenta/ajustes.module.css";
import { AvisosYAspecto } from "@/components/cuenta/avisos-y-aspecto";
import {
  CLASE_FILA,
  COMPARTIDO_DE_AJUSTES,
  ContenidoDeFila,
  FilaDeAjustes,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
} from "@/components/cuenta/lista-de-ajustes";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { VerTutorial } from "@/components/bienvenida/ver-tutorial";
import { TUTORIAL_ACTIVO } from "@/components/bienvenida/tutorial-estado";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import { mandaElGrupo, leerPertenenciaAGrupo, type PertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { inicialesDe } from "@/lib/athlete/nota-del-entrenador";
import { leerNombreDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { TEXTOS_DEL_RELOJ } from "@/lib/intervals-icu/textos-del-reloj";
import { ETIQUETA_ESTADO, estadoDeServicios } from "@/lib/integraciones/pasos";
import { VERSION_APP } from "@/lib/pwa/version";
import { BARRAS_DEL_TEMA } from "@/lib/tema/barras";
import { leerTemaDeLaPeticion } from "@/lib/tema/servidor";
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
 * Con la base de iPhone (23-dic-2026, maqueta aprobada): la fila de la cuenta
 * arriba (quién eres, tu club, tu grupo y tu entrenador) y debajo listas
 * agrupadas de iOS, en este orden: «Tu plan», «Avisos y aspecto» (los avisos
 * son ahora un interruptor en su fila, y «Apariencia» es nueva: Sistema, Claro
 * u Oscuro), «Cuenta», «Ayuda», «Tus datos», «Legal», «Más» y «Cerrar sesión»
 * sola al final. Cada fila dice a la derecha lo que ya hay, o en ámbar lo que
 * falta. Las piezas, en `components/cuenta/lista-de-ajustes.tsx`.
 *
 * En ordenador es la misma columna, con tope de ancho: una fila de una línea
 * estirada a 1100 px no se lee.
 */

/** Lee una columna de `athletes`; `campo` es una clave real de la fila. */
function leer<T>(athlete: Athlete, campo: keyof Athlete, porDefecto: T): T {
  const valor: unknown = athlete[campo];
  return (valor ?? porDefecto) as T;
}

/**
 * `resumen` es el DATO en corto, en gris a la derecha de la fila; `falta`, el
 * aviso ámbar que dice lo que le queda por decir, y que va EN LUGAR del dato.
 * Sin `falta`, la ficha está completa (no lleva marca de «hecho»: como en
 * Integraciones, lo completo no se celebra).
 */
type Estado = { completo: boolean; resumen: string; falta?: string };

/** Lo que dice una tarjeta cuando su consulta falla. */
const NO_COMPROBADO: Estado = {
  completo: false,
  resumen: "Sin comprobar",
};

/* ── Los tres estados ────────────────────────────────────────────────────── */

function estadoSemana(athlete: Athlete, pertenencia: PertenenciaAGrupo): Estado {
  // De grupo: sus días y horas los marca el grupo; no es un hueco suyo.
  if (mandaElGrupo(pertenencia)) {
    return { completo: true, resumen: "Los de tu grupo" };
  }
  const horas = leer<number | null>(athlete, "weekly_hours_target", null);
  const dias = leer<number[]>(athlete, "available_days", []);

  // Sin horas el sembrador asume 7 h de principiante: es el hueco más caro.
  if (typeof horas !== "number" || horas <= 0) {
    return { completo: false, resumen: "Sin horas ni días", falta: "Faltan tus horas" };
  }

  // Sin días marcados cuenta como todos (así lo lee el plan).
  const cuantos = dias.length === 0 ? 7 : dias.length;
  // Coma decimal: «9.5 h» se lee a inglés en una app que habla español.
  const horasTexto = String(horas).replace(".", ",");
  return { completo: true, resumen: `${horasTexto} h · ${cuantos} ${cuantos === 1 ? "día" : "días"}` };
}

function estadoUmbrales(f: Record<string, number | null> | null): Estado {
  if (!f) return { completo: false, resumen: "Sin umbrales", falta: "Faltan umbrales" };

  const puestos: string[] = [];
  const faltan: string[] = [];

  const marcar = (valor: number | null | undefined, texto: string, formato: string) => {
    if (typeof valor === "number" && valor > 0) puestos.push(formato);
    else faltan.push(texto);
  };

  marcar(f.ftp_watts, "FTP", `FTP ${f.ftp_watts} W`);
  const ritmo = f.threshold_pace_s_per_km;
  marcar(
    ritmo,
    "ritmo de carrera",
    ritmo ? `Carrera ${Math.floor(ritmo / 60)}:${String(ritmo % 60).padStart(2, "0")} /km` : "",
  );
  const css = f.css_swim_s_per_100m;
  marcar(
    css,
    "ritmo de nado",
    css ? `Nado ${Math.floor(css / 60)}:${String(css % 60).padStart(2, "0")} /100 m` : "",
  );
  marcar(f.threshold_hr, "pulso de umbral", `Umbral ${f.threshold_hr} lpm`);

  // A la derecha de la fila cabe UN dato: el primero que haya (los demás, en /zonas).
  if (faltan.length === 0) return { completo: true, resumen: puestos[0] };

  return {
    completo: false,
    resumen: puestos.length > 0 ? puestos[0] : "Sin umbrales",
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

  return { completo: true, resumen: cuantas };
}

/** «Alcobendas · 3 sitios» · «Sin guardar»: lo que dice la fila del tiempo. */
function detalleDeSitios({ sitios, fallo }: Awaited<ReturnType<typeof leerMisSitios>>): string {
  if (fallo) return "Sin comprobar";
  if (sitios.length === 0) return "Sin guardar";
  return sitios.length === 1 ? sitios[0].nombre : `${sitios[0].nombre} y ${sitios.length - 1} más`;
}

/** «IA: no» · «Todo dado» · lo que dice la fila de Privacidad y consentimientos. */
function detalleDePermisos(l: LecturaDeConsentimientos): string {
  if (!l.ok) return "Sin comprobar";
  const salud = l.estado.salud?.otorgado ? "Salud: sí" : "Salud: no";
  const ia = l.estado.ia_salud?.otorgado ? "IA: sí" : "IA: no";
  return `${salud} · ${ia}`;
}

export default async function AjustesPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador) y su FC:
  // el resumen tiene que decir lo mismo que /zonas.
  // Todo a la vez (sus sitios también: antes se esperaban DESPUÉS, en medio del JSX).
  const [vigentes, eventos, pertenencia, { entrada, reloj }, permisos, sitios, entrenador, tema] = await Promise.all([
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
    // Quién le entrena, para la fila de la cuenta y el pie de los avisos.
    leerNombreDelEntrenador(athlete.coach_id),
    // El tema de la cookie: la fila «Apariencia» lo dice desde el primer HTML.
    leerTemaDeLaPeticion(),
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

  // La fila de la cuenta: su nombre, y de dónde es (el club de este despliegue,
  // si lo tiene, y su grupo). No hay tabla de clubes: el club es la marca.
  const nombre = [athlete.first_name, athlete.last_name].filter(Boolean).join(" ").trim() || "Tu cuenta";
  const deDonde = [marca.id !== MARCA_POR_DEFECTO ? marca.nombre : null, pertenencia.grupo]
    .filter(Boolean)
    .join(" · ");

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
              {/* LA CUENTA — quién eres y con quién entrenas. No lleva a ninguna
                  parte: no hay pantalla de perfil que editar. */}
              <GrupoDeAjustes id="ajustes-cuenta-tuya" className="pt-2!">
                <div className={s.perfil}>
                  <span className={s.avatar} aria-hidden>
                    {inicialesDe(nombre)}
                  </span>
                  <div className={s.perfilTexto}>
                    <p className={s.perfilNombre}>{nombre}</p>
                    {deDonde ? <p className={s.perfilSub}>{deDonde}</p> : null}
                    {entrenador ? <p className={s.perfilSub}>Te entrena {entrenador}</p> : null}
                  </div>
                </div>
              </GrupoDeAjustes>

              {/* TU PLAN — las tres fichas con estado que eran «Mi perfil». */}
              <GrupoDeAjustes id="ajustes-tu-plan" titulo="Tu plan" tour="ajustes-plan">
                <FilaDeAjustes
                  href="/ajustes/disponibilidad"
                  icono={Clock}
                  color="laton"
                  titulo="Disponibilidad"
                  valor={semana.falta ? undefined : semana.resumen}
                  falta={semana.falta}
                />
                <FilaDeAjustes
                  href="/zonas"
                  icono={iconoNexo("pulso")}
                  color="rojo"
                  titulo="Zonas y umbrales"
                  valor={umbrales.falta ? undefined : umbrales.resumen}
                  falta={umbrales.falta}
                  compartido={COMPARTIDO_DE_AJUSTES.zonas}
                />
                {/* Sin carrera apuntada, el alta ya abierta (plan de intuitividad, P4). */}
                <FilaDeAjustes
                  href={eventos !== null && eventos.length === 0 ? "/objetivos?nuevo=1" : "/objetivos"}
                  icono={Flag}
                  color="azul"
                  titulo="Objetivos"
                  valor={objetivos.falta ? undefined : objetivos.resumen}
                  falta={objetivos.falta}
                />
              </GrupoDeAjustes>

              {/* AVISOS Y ASPECTO — el interruptor de los avisos push de este
                  dispositivo y el tema de la app (components/cuenta/avisos-y-aspecto). */}
              <AvisosYAspecto temaInicial={tema} barras={BARRAS_DEL_TEMA} entrenador={entrenador} />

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
                    color="azul"
                    titulo="Tu grupo"
                    valor={pertenencia.grupo}
                  />
                ) : null}
                <FilaDeAjustes
                  href="/donde-entrenar"
                  tour="ajustes-donde-entrenar"
                  icono={MapPin}
                  color="verde"
                  titulo="Dónde entrenar"
                  detalle="Rutas, tramos, piscinas y pistas"
                />
                {/* Sus rutas guardadas y el tiempo por el camino (18-nov-2026). */}
                <FilaDeAjustes href="/rutas" icono={Route} color="verde" titulo="Mis rutas" />
                {/* La localidad del tiempo de sus sesiones (components/meteo). */}
                <FilaDeAjustes
                  href="/ajustes/tiempo"
                  icono={CloudSun}
                  color="azul"
                  titulo="Tus sitios para el tiempo"
                  valor={detalleDeSitios(sitios)}
                />
                <FilaDeAjustes
                  href="/integraciones"
                  tour="ajustes-integraciones"
                  icono={Watch}
                  color="noche"
                  titulo="Integraciones"
                  // Las marcas que conoce, no la del puente (plan de intuitividad, P8).
                  // Sin reloj automático, nunca «conectado»: un enlace de antes
                  // del 20-dic sin token no trae nada (lib/intervals-icu/reloj-automatico.ts).
                  detalle={
                    reloj.automatico
                      ? `${TEXTOS_DEL_RELOJ.automatico.filaDeAjustes}, ${ETIQUETA_ESTADO[estados.intervals].toLowerCase()}`
                      : reloj.conectable
                        ? `${TEXTOS_DEL_RELOJ.automatico.filaDeAjustes}, ${ETIQUETA_ESTADO.no.toLowerCase()}`
                        : TEXTOS_DEL_RELOJ.aMano.filaDeAjustes
                  }
                />
              </GrupoDeAjustes>

              {/* AYUDA — la guía de cada pantalla (`/ayuda`) y el recorrido de
                  bienvenida, juntos y antes de los datos: es lo que busca quien
                  empieza (plan de intuitividad, P1). */}
              <GrupoDeAjustes id="ajustes-ayuda" titulo="Ayuda">
                <FilaDeAjustes href="/ayuda" titulo="Guía de Nexo" detalle="Cada pantalla y cada palabra, en llano" />
                {/* Vuelve a abrir la bienvenida del primer día (components/bienvenida). */}
                {TUTORIAL_ACTIVO ? <VerTutorial /> : null}
              </GrupoDeAjustes>

              {/* TUS DATOS — sus derechos RGPD: llevárselos (`app/api/mis-datos`)
                  y borrarse (`/ajustes/borrar-cuenta`, con la confirmación fuerte). */}
              <GrupoDeAjustes id="ajustes-datos" titulo="Tus datos">
                {/* Sus permisos: ver, dar y retirar (auditoría 10-nov, R-01/R-08). */}
                <FilaDeAjustes
                  href="/ajustes/privacidad"
                  titulo="Privacidad y consentimientos"
                  detalle={detalleDePermisos(permisos)}
                />
                {/* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */}
                <a href="/api/mis-datos" download className={CLASE_FILA}>
                  <ContenidoDeFila
                    titulo="Descargar mis datos"
                    chevron={false}
                    derecha={<Download className={cn(f.accion, "size-5")} aria-hidden />}
                  />
                </a>
                <FilaDeAjustes href="/ajustes/borrar-cuenta" titulo="Borrar mi cuenta" peligro />
              </GrupoDeAjustes>

              {/* Los textos legales, siempre a mano (R-08). Páginas públicas. */}
              <GrupoDeAjustes id="ajustes-legal" titulo="Legal">
                <FilaDeAjustes href="/privacidad" titulo="Política de privacidad" />
                <FilaDeAjustes href="/terminos" titulo="Términos de uso" />
              </GrupoDeAjustes>

              <GrupoDeAjustes id="ajustes-mas" titulo="Más">
                <FilaDeAjustes href="/actividades" titulo="Actividades" />
                {/* TEMPORAL («Mandar una mejora»): se quita con QUITAR-SUGERENCIAS.md. */}
                <FilaDeAjustes href="/ajustes/mejora" titulo="Mandar una mejora" detalle="Un fallo o una idea" />
              </GrupoDeAjustes>

              {/* Sola en su tarjeta y centrada, como en iOS: lo último de la pantalla. */}
              <GrupoDeAjustes id="ajustes-salir">
                <form action={logoutAction}>
                  <button type="submit" className={cn(CLASE_FILA, f.peligro, f.centrada, "cursor-pointer")}>
                    <ContenidoDeFila titulo="Cerrar sesión" chevron={false} />
                  </button>
                </form>
              </GrupoDeAjustes>
            </GruposDeAjustes>

            {/* El pie de la app: su símbolo, la versión desplegada (sha corto,
                para comprobar que se ha actualizado sola) y de quién es. */}
            <footer className={s.pieApp}>
              <SimboloDeMarca size={28} />
              <p>
                Versión {VERSION_APP}
                {marca.id !== MARCA_POR_DEFECTO ? ` · ${marca.nombre}` : null} · by Nexo
              </p>
            </footer>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
