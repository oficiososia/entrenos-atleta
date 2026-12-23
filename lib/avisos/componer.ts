/**
 * componer.ts — DE FILAS QUE YA EXISTEN A AVISOS. PURO: sin base de datos ni
 * reloj propio (la hora entra como argumento).
 *
 * Cada fuente trae su hora, y con eso basta para hacer un aviso:
 *   · mensajes de tu entrenador (`coach_athlete_messages`): los del chat, uno
 *     por día; los anclados a una sesión, uno por sesión;
 *   · sesiones nuevas (`workout_assignments.created_at`): las de cada día en
 *     que tu entrenador te las puso, juntas;
 *   · insignias ganadas (`grupo_insignias_de`);
 *   · tu carrera que se acerca (`athlete_goal_events`): un recordatorio a dos
 *     semanas, a una, a tres días, la víspera y el día.
 *
 * Lo que NO sale de aquí, porque nada guarda cuándo pasó: que te CAMBIEN una
 * sesión (no hay `updated_at`), los aplausos y comentarios del grupo en lo
 * tuyo (pedirlos es una consulta por entreno) y que tu reloj haya dejado de
 * mandar. Eso espera a la tabla de avisos.
 *
 * Solo se usa lo del propio atleta: ningún aviso enseña nada de otro.
 */

import { hrefDeLaSesion, hrefDelCalendario, HREF_DE_LA_CARRERA, HREF_DE_LAS_INSIGNIAS, HREF_DEL_CHAT } from "./destinos";
import { TOPE_DE_AVISOS, VENTANA_DIAS, type Aviso, type DisciplinaDeAviso } from "./modelo";

/* ── Las filas, tal cual llegan ─────────────────────────────────────────── */

export interface FilaMensaje {
  id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
  assignment_id: string | null;
}

/** La sesión a la que se ancla un comentario. */
export interface FilaSesionComentada {
  id: string;
  scheduled_date: string;
  disciplina: string | null;
}

export interface FilaSesionNueva {
  id: string;
  scheduled_date: string;
  created_at: string;
}

export interface FilaInsigniaGanada {
  id: string;
  /** Su título ya compuesto (`tituloDeInsignia`). */
  titulo: string;
  ganada_en: string;
}

export interface FilaCarrera {
  id: string;
  name: string;
  /** `YYYY-MM-DD`. */
  event_date: string;
}

export interface Fuentes {
  /** Cómo se llama tu entrenador en una frase: «Borja» o «Tu entrenador». */
  entrenador: string;
  mensajes: readonly FilaMensaje[];
  sesiones: readonly FilaSesionComentada[];
  nuevas: readonly FilaSesionNueva[];
  insignias: readonly FilaInsigniaGanada[];
  carreras: readonly FilaCarrera[];
}

export const SIN_FUENTES: Fuentes = {
  entrenador: "Tu entrenador",
  mensajes: [],
  sesiones: [],
  nuevas: [],
  insignias: [],
  carreras: [],
};

/* ── Días, en la hora de Madrid ─────────────────────────────────────────── */

const DIA_MADRID = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const HORA_MADRID = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "numeric",
  minute: "2-digit",
  hour12: false,
});

/** El día (`YYYY-MM-DD`) que es en Madrid en ese instante. */
export function diaEnMadrid(instante: Date): string {
  return DIA_MADRID.format(instante);
}

function utc(dia: string): number {
  return Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)));
}

/** Días de `a` a `b` (positivo si `b` es posterior). */
export function diasEntre(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

export function sumarDias(dia: string, n: number): string {
  return new Date(utc(dia) + n * 86_400_000).toISOString().slice(0, 10);
}

const SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const SEMANA_CORTA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function partes(dia: string) {
  const d = new Date(utc(dia));
  return { semana: d.getUTCDay(), numero: d.getUTCDate(), mes: d.getUTCMonth() };
}

/** «de hoy», «de ayer», «de mañana», «del martes», «del 3 de enero». */
export function delDia(dia: string, hoy: string): string {
  const n = diasEntre(hoy, dia);
  if (n === 0) return "de hoy";
  if (n === -1) return "de ayer";
  if (n === 1) return "de mañana";
  const p = partes(dia);
  if (Math.abs(n) <= 6) return `del ${SEMANA[p.semana]}`;
  return `del ${p.numero} de ${MES[p.mes]}`;
}

/** «hoy», «mañana», «el jueves», «el 3 de enero». */
export function elDia(dia: string, hoy: string): string {
  const n = diasEntre(hoy, dia);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  const p = partes(dia);
  if (Math.abs(n) <= 6) return `el ${SEMANA[p.semana]}`;
  return `el ${p.numero} de ${MES[p.mes]}`;
}

/** «Domingo 3 de enero». */
export function fechaConDia(dia: string): string {
  const p = partes(dia);
  const semana = SEMANA[p.semana];
  return `${semana[0].toUpperCase()}${semana.slice(1)} ${p.numero} de ${MES[p.mes]}`;
}

/* ── Piezas ─────────────────────────────────────────────────────────────── */

/** El trozo del id que va en el del aviso: corto, sin guiones. */
function trozo(id: string): string {
  return id.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase() || "0";
}

/** Un mensaje en una o dos líneas: sin saltos ni espacios de más. */
export function resumen(texto: string | null | undefined, tope = 180): string | null {
  const limpio = (texto ?? "").replace(/\s+/g, " ").trim();
  if (!limpio) return null;
  return limpio.length > tope ? `${limpio.slice(0, tope - 1).trimEnd()}…` : limpio;
}

/** El nombre de pila para la frase: «Borja Pérez» → «Borja». */
export function nombreEnFrase(nombre: string | null | undefined): string {
  const limpio = (nombre ?? "").trim();
  if (!limpio || limpio === SIN_FUENTES.entrenador) return SIN_FUENTES.entrenador;
  return limpio.split(/\s+/)[0];
}

const DISCIPLINAS: readonly DisciplinaDeAviso[] = ["natacion", "ciclismo", "carrera", "fuerza"];

function disciplinaDe(codigo: string | null): DisciplinaDeAviso | null {
  const c = (codigo ?? "").toLowerCase();
  return DISCIPLINAS.find((d) => d === c) ?? null;
}

const SESION_DE: Record<DisciplinaDeAviso, string> = {
  natacion: "tu sesión de natación",
  ciclismo: "tu sesión de bici",
  carrera: "tu sesión de carrera",
  fuerza: "tu sesión de fuerza",
};

function dentroDeLaVentana(instante: string, ahora: Date): boolean {
  const t = Date.parse(instante);
  return Number.isFinite(t) && ahora.getTime() - t <= VENTANA_DIAS * 86_400_000;
}

/* ── Mensajes ───────────────────────────────────────────────────────────── */

function deMensajes(f: Fuentes, ahora: Date, hoy: string): Aviso[] {
  const out: Aviso[] = [];
  const vivos = f.mensajes
    .filter((m) => dentroDeLaVentana(m.created_at, ahora))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  // Los del chat: los de cada día, juntos.
  const porDia = new Map<string, FilaMensaje[]>();
  for (const m of vivos) {
    if (m.assignment_id) continue;
    const dia = diaEnMadrid(new Date(m.created_at));
    porDia.set(dia, [...(porDia.get(dia) ?? []), m]);
  }
  for (const tanda of porDia.values()) {
    const ultimo = tanda[0];
    const n = tanda.length;
    out.push({
      id: `m${trozo(ultimo.id)}`,
      tipo: "mensaje",
      titulo: n === 1 ? `${f.entrenador} te ha escrito` : `${f.entrenador} te ha escrito ${n} mensajes`,
      detalle: resumen(ultimo.body),
      cuando: ultimo.created_at,
      href: HREF_DEL_CHAT,
      accion: "Abrir el chat",
      leidoEnOrigen: tanda.every((m) => m.read_at != null),
    });
  }

  // Los anclados a una sesión: uno por sesión, con lo último que dijo.
  const sesiones = new Map(f.sesiones.map((s) => [s.id, s]));
  const porSesion = new Map<string, FilaMensaje[]>();
  for (const m of vivos) {
    if (!m.assignment_id) continue;
    porSesion.set(m.assignment_id, [...(porSesion.get(m.assignment_id) ?? []), m]);
  }
  for (const [sesionId, suyos] of porSesion) {
    const ultimo = suyos[0];
    const sesion = sesiones.get(sesionId);
    const disciplina = sesion ? disciplinaDe(sesion.disciplina) : null;
    out.push({
      id: `c${trozo(ultimo.id)}`,
      tipo: "comentario",
      titulo: sesion
        ? `${f.entrenador} ha comentado ${disciplina ? SESION_DE[disciplina] : "tu sesión"} ${delDia(sesion.scheduled_date, hoy)}`
        : `${f.entrenador} ha comentado una sesión tuya`,
      detalle: resumen(ultimo.body),
      cuando: ultimo.created_at,
      // Sin la sesión (se quitó del plan), el comentario sigue en el chat.
      href: sesion ? hrefDeLaSesion(sesion.scheduled_date, sesion.id) : HREF_DEL_CHAT,
      accion: sesion ? "Ver la sesión" : "Abrir el chat",
      leidoEnOrigen: suyos.every((m) => m.read_at != null),
      disciplina,
    });
  }
  return out;
}

/* ── Sesiones nuevas ────────────────────────────────────────────────────── */

function deSesionesNuevas(f: Fuentes, ahora: Date, hoy: string): Aviso[] {
  const porDia = new Map<string, FilaSesionNueva[]>();
  for (const s of f.nuevas) {
    // Las de antes de hoy ya no son «te han puesto»: o se hicieron o pasaron.
    if (!dentroDeLaVentana(s.created_at, ahora) || s.scheduled_date < hoy) continue;
    const dia = diaEnMadrid(new Date(s.created_at));
    porDia.set(dia, [...(porDia.get(dia) ?? []), s]);
  }
  const out: Aviso[] = [];
  for (const tanda of porDia.values()) {
    const ultima = [...tanda].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const fechas = tanda.map((s) => s.scheduled_date).sort();
    const primera = fechas[0];
    const final = fechas[fechas.length - 1];
    const n = tanda.length;
    if (n === 1) {
      out.push({
        id: `p${trozo(ultima.id)}1`,
        tipo: "plan",
        titulo: `Tienes una sesión nueva para ${elDia(primera, hoy)}`,
        detalle: null,
        cuando: ultima.created_at,
        href: hrefDeLaSesion(primera, ultima.id),
        accion: "Ver la sesión",
        leidoEnOrigen: false,
      });
      continue;
    }
    out.push({
      id: `p${trozo(ultima.id)}${n.toString(36)}`,
      tipo: "plan",
      titulo: `Tienes ${n} sesiones nuevas en tu plan`,
      detalle:
        primera === final
          ? `Todas para ${elDia(primera, hoy)}.`
          : `La primera, ${elDia(primera, hoy)}. La última, ${elDia(final, hoy)}.`,
      cuando: ultima.created_at,
      href: hrefDelCalendario(primera),
      accion: "Ver el calendario",
      leidoEnOrigen: false,
    });
  }
  return out;
}

/* ── Insignias ──────────────────────────────────────────────────────────── */

function deInsignias(f: Fuentes, ahora: Date): Aviso[] {
  return f.insignias
    .filter((i) => dentroDeLaVentana(i.ganada_en, ahora))
    .map((i) => ({
      id: `i${trozo(i.id)}`,
      tipo: "insignia" as const,
      titulo: "Has ganado una insignia",
      detalle: i.titulo,
      cuando: i.ganada_en,
      href: HREF_DE_LAS_INSIGNIAS,
      accion: "Ver tus insignias",
      leidoEnOrigen: false,
    }));
}

/* ── Tu carrera se acerca ───────────────────────────────────────────────── */

/** A cuántos días de la carrera se avisa. */
export const HITOS_DE_CARRERA = [14, 7, 3, 1, 0] as const;

function fraseDeCarrera(hito: number, nombre: string): string {
  if (hito === 0) return `Hoy es ${nombre}`;
  if (hito === 1) return `Mañana es ${nombre}`;
  if (hito === 7) return `Queda una semana para ${nombre}`;
  if (hito === 14) return `Quedan dos semanas para ${nombre}`;
  return `Quedan ${hito} días para ${nombre}`;
}

function deCarreras(f: Fuentes, ahora: Date, hoy: string): Aviso[] {
  const out: Aviso[] = [];
  for (const c of f.carreras) {
    const faltan = diasEntre(hoy, c.event_date);
    if (!Number.isFinite(faltan) || faltan < 0 || faltan > HITOS_DE_CARRERA[0]) continue;
    // El último hito que ya se ha cruzado: a 5 días, el de «una semana».
    const hito = [...HITOS_DE_CARRERA].reverse().find((h) => h >= faltan) ?? HITOS_DE_CARRERA[0];
    // A primera hora (las 7 o las 8 en Madrid) del día en que se cruzó.
    const cruce = Date.parse(`${sumarDias(c.event_date, -hito)}T06:00:00Z`);
    const nombre = c.name.trim() || "tu carrera";
    out.push({
      id: `r${trozo(c.id)}${String(hito).padStart(2, "0")}`,
      tipo: "carrera",
      titulo: fraseDeCarrera(hito, nombre),
      detalle: `${fechaConDia(c.event_date)}.`,
      cuando: new Date(Math.min(cruce, ahora.getTime())).toISOString(),
      href: HREF_DE_LA_CARRERA,
      accion: "Preparar la carrera",
      leidoEnOrigen: false,
    });
  }
  return out;
}

/* ── Todo junto ─────────────────────────────────────────────────────────── */

/** Los avisos de hoy hacia atrás, lo último primero, sin pasar del tope. */
export function componerAvisos(f: Fuentes, ahora: Date): Aviso[] {
  const hoy = diaEnMadrid(ahora);
  const todos = [...deMensajes(f, ahora, hoy), ...deSesionesNuevas(f, ahora, hoy), ...deInsignias(f, ahora), ...deCarreras(f, ahora, hoy)];
  const vistos = new Set<string>();
  return todos
    .filter((a) => Number.isFinite(Date.parse(a.cuando)) && !vistos.has(a.id) && vistos.add(a.id))
    .sort((a, b) => Date.parse(b.cuando) - Date.parse(a.cuando) || a.id.localeCompare(b.id))
    .slice(0, TOPE_DE_AVISOS);
}

/* ── En la pantalla: por días y con su hora ─────────────────────────────── */

export type ClaveDeGrupo = "hoy" | "semana" | "antes";

/** Un aviso listo para pintar: con su hora dicha y en milisegundos. */
export interface AvisoPintado extends Aviso {
  cuandoMs: number;
  /** «18:42», «ayer», «mar», «12 dic». */
  hora: string;
  /** Para quien lo escucha: «hoy a las 18:42», «el martes», «el 12 de diciembre». */
  horaDicha: string;
}

export interface GrupoDeAvisos {
  clave: ClaveDeGrupo;
  titulo: string;
  avisos: AvisoPintado[];
}

const TITULO: Record<ClaveDeGrupo, string> = { hoy: "Hoy", semana: "Esta semana", antes: "Antes" };

function pintar(a: Aviso, hoy: string): { grupo: ClaveDeGrupo; aviso: AvisoPintado } {
  const instante = new Date(a.cuando);
  const dia = diaEnMadrid(instante);
  // Un reloj adelantado no manda un aviso al futuro: como mucho, es de hoy.
  const hace = Math.max(0, diasEntre(dia, hoy));
  const p = partes(dia);
  const base = { ...a, cuandoMs: instante.getTime() };
  if (hace === 0) {
    const hora = HORA_MADRID.format(instante);
    return { grupo: "hoy", aviso: { ...base, hora, horaDicha: `hoy a las ${hora}` } };
  }
  if (hace === 1) return { grupo: "semana", aviso: { ...base, hora: "ayer", horaDicha: "ayer" } };
  if (hace <= 6) {
    return { grupo: "semana", aviso: { ...base, hora: SEMANA_CORTA[p.semana], horaDicha: `el ${SEMANA[p.semana]}` } };
  }
  return {
    grupo: "antes",
    aviso: { ...base, hora: `${p.numero} ${MES_CORTO[p.mes]}`, horaDicha: `el ${p.numero} de ${MES[p.mes]}` },
  };
}

/** Los avisos (ya ordenados) en «Hoy», «Esta semana» y «Antes». Sin grupos vacíos. */
export function agrupar(avisos: readonly Aviso[], ahora: Date): GrupoDeAvisos[] {
  const hoy = diaEnMadrid(ahora);
  const cajas: Record<ClaveDeGrupo, AvisoPintado[]> = { hoy: [], semana: [], antes: [] };
  for (const a of avisos) {
    const { grupo, aviso } = pintar(a, hoy);
    cajas[grupo].push(aviso);
  }
  return (["hoy", "semana", "antes"] as const)
    .filter((clave) => cajas[clave].length > 0)
    .map((clave) => ({ clave, titulo: TITULO[clave], avisos: cajas[clave] }));
}
