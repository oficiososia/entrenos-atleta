/**
 * TUS MEJORES MARCAS — la lista corta de /analitica: el mejor tiempo en 5 km,
 * 10 km, media y maratón, y los mejores vatios en 5 min, 20 min y 1 h, sacados
 * de las curvas de picos del HISTÓRICO (`getPicosForAthlete`, las mismas que
 * pinta la gráfica de debajo: no se cuenta nada otra vez).
 *
 * Una marca es «nueva» si se consiguió en los últimos `DIAS_DE_MARCA_NUEVA`
 * días, hoy incluido. Solo salen las que tienen dato: sin carreras con ritmo no
 * hay fila de 5 km.
 *
 * Puro: devuelve números y días; los escribe `components/analitica/mejores-marcas.tsx`.
 */
import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import type { CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";

/** Cuántos días dura una marca como «nueva». */
export const DIAS_DE_MARCA_NUEVA = 30;

/** Las distancias de carrera de la lista (subconjunto de `DISTANCIAS_DE_PICOS_M`). */
export const DISTANCIAS_DE_LA_LISTA_M: readonly number[] = [5000, 10000, 21097, 42195];

/** Las duraciones de bici de la lista (subconjunto de `VENTANAS_DE_PICOS_S`). */
export const DURACIONES_DE_LA_LISTA_S: readonly number[] = [300, 1200, 3600];

export type MarcaDelAtleta =
  | { disciplina: "carrera"; distanciaM: number; segundos: number; dia: string | null; nueva: boolean }
  | { disciplina: "ciclismo"; duracionS: number; vatios: number; dia: string | null; nueva: boolean };

/** `AAAA-MM-DD` de un `start_date_local` o un ISO con hora. */
const diaDe = (iso: string | null): string | null => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null);

function diasAntes(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export function mejoresMarcas({
  potencia,
  ritmo,
  hoy,
  bici,
  carrera,
}: {
  /** Las curvas del histórico. */
  potencia: CurvaDePotencia;
  ritmo: CurvaDeRitmo;
  /** `AAAA-MM-DD`, el mismo «hoy» con que el servidor calculó las curvas. */
  hoy: string;
  /** Qué deportes enseña la pantalla (el filtro de deporte). */
  bici: boolean;
  carrera: boolean;
}): MarcaDelAtleta[] {
  const desde = diasAntes(hoy, DIAS_DE_MARCA_NUEVA - 1);
  const esNueva = (dia: string | null) => dia != null && dia >= desde && dia <= hoy;
  const marcas: MarcaDelAtleta[] = [];

  if (carrera) {
    for (const m of DISTANCIAS_DE_LA_LISTA_M) {
      const p = ritmo.puntos.find((x) => x.distancia_m === m);
      if (p?.segundos == null || p.segundos <= 0) continue;
      const dia = diaDe(p.dia);
      marcas.push({ disciplina: "carrera", distanciaM: m, segundos: p.segundos, dia, nueva: esNueva(dia) });
    }
  }
  if (bici) {
    for (const s of DURACIONES_DE_LA_LISTA_S) {
      const p = potencia.puntos.find((x) => x.duration_s === s);
      if (!p || !(p.max_watts > 0)) continue;
      const dia = diaDe(p.achieved_at);
      marcas.push({ disciplina: "ciclismo", duracionS: s, vatios: p.max_watts, dia, nueva: esNueva(dia) });
    }
  }
  return marcas;
}
