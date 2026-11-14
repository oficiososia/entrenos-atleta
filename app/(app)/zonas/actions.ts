"use server";

import { LIMITE_RITMO } from "@/lib/athlete/limites";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/actividades/metrics-backfill";
import {
  buildThresholdProposals,
  type ProposalDisciplineCode,
  type ThresholdProposal,
  type UmbralesEnPantalla,
} from "@/lib/athlete/threshold-proposal";
import {
  getAthleteZones,
  umbralesEnPantalla,
} from "@/lib/athlete/zones-queries";
import type { Database } from "@/lib/database.types";
import { validarFisiologia } from "@/lib/athlete/rangos-fisiologicos";

/**
 * Las acciones de /zonas. DOS caminos que no se mezclan (2026-10-11):
 *
 *   · FC umbral y FC máxima → `athlete_physiology`, directamente. Son del
 *     atleta: no tienen contraparte en `athlete_thresholds`.
 *   · FTP, ritmo umbral y CSS → PROPUESTA al entrenador
 *     (`athlete_propose_threshold`). El umbral es suyo: vive en
 *     `athlete_thresholds` y physiology es su espejo para el TSS. La base ya
 *     no deja al atleta escribir esas tres columnas de physiology (migración
 *     20261011110000_umbral_fuente_unica, repo del entrenador).
 *
 * Una propuesta que no llega SE DICE. Antes se tragaba con un `console.warn`
 * («guardado principal OK») y el entrenador nunca se enteraba: 0 propuestas
 * en la base con un atleta que llevaba semanas con otro FTP.
 */
export type SaveResult =
  | {
      ok: true;
      tssUpdated: number;
      unscored: number;
      blocked: number;
      /** Si se recalculó el TSS (solo cuando cambia la FC, que es lo que lo mueve aquí). */
      tssRecalculado: boolean;
      /** Disciplinas cuyo umbral se ha propuesto al entrenador en este guardado. */
      propuestas: ProposalDisciplineCode[];
      /** Avisos que no impiden guardar pero hay que enseñar. */
      avisos: string[];
    }
  | { ok: false; error: string };

type SC = SupabaseClient<Database>;

/**
 * Las acciones LEEN el estado actual antes de escribir: la FC que no tocan, y
 * el umbral vigente con el que comparar lo que el atleta escribe. Si esa
 * lectura falla, NO se guarda nada: mejor no guardar que borrar, o que
 * proponerle al entrenador lo que ya tiene.
 */
const LECTURA_PREVIA_FALLIDA =
  "No hemos podido leer tus umbrales actuales, así que no se ha guardado nada. Inténtalo de nuevo.";

const NOMBRE: Record<ProposalDisciplineCode, string> = {
  natacion: "CSS",
  carrera: "ritmo umbral",
  ciclismo: "FTP",
};

function parseMmSs(value: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  // Tope del campo (`maxLength`), también en el servidor (QA 9-nov, MAS-07).
  if (trimmed === "" || trimmed.length > LIMITE_RITMO) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!m) {
    // permit also plain seconds
    const n = Number(trimmed);
    if (Number.isFinite(n) && n > 0) return n;
    return null;
  }
  const mins = Number(m[1]);
  const secs = Number(m[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  if (secs < 0 || secs >= 60) return null;
  return mins * 60 + secs;
}

function parsePositiveInt(value: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/** `athletes.body_weight_kg`, o `null` si no está informado. */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = athlete.body_weight_kg;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? raw
    : null;
}

/**
 * El umbral vigente (el del entrenador) en la moneda de /zonas. `null` si no
 * se ha podido leer.
 */
async function leerVigente(
  supabase: SC,
  athlete: Athlete,
  ftpWattsEspejo: number | null,
): Promise<UmbralesEnPantalla | null> {
  const zonas = await getAthleteZones(supabase, athlete.id, {
    ftpWattsEspejo,
    bodyWeightKg: extractBodyWeightKg(athlete),
  });
  return zonas ? umbralesEnPantalla(zonas) : null;
}

/**
 * Manda cada propuesta a la RPC. Devuelve las que llegaron y el primer error,
 * si lo hubo. No traga nada: quien llama decide cómo decirlo.
 */
async function enviarPropuestas(
  supabase: SC,
  athlete: Athlete,
  propuestas: ThresholdProposal[],
  source: "athlete_zones" | "athlete_modeled_ftp",
): Promise<{ enviadas: ProposalDisciplineCode[]; fallo: string | null }> {
  const enviadas: ProposalDisciplineCode[] = [];
  for (const p of propuestas) {
    // Los opcionales de la RPC tienen `default null` en SQL: el «no aplica»
    // viaja como ausente y Postgres pone el null.
    const { error } = await supabase.rpc("athlete_propose_threshold", {
      p_athlete_id: athlete.id,
      p_discipline_id: p.disciplineId,
      p_pace_seconds: p.proposedPaceSeconds ?? undefined,
      p_cycling_decimal: p.proposedCyclingDecimal ?? undefined,
      p_source: source,
    });
    if (error) {
      console.error(`[zonas.propose] ${p.disciplineCode}`, error);
      return {
        enviadas,
        fallo: `No hemos podido enviar tu ${NOMBRE[p.disciplineCode]} a tu entrenador (${error.message}).`,
      };
    }
    enviadas.push(p.disciplineCode);
  }
  return { enviadas, fallo: null };
}

async function recalcularTss(
  supabase: SC,
  athleteId: string,
  etiqueta: string,
): Promise<{ tssUpdated: number; unscored: number; blocked: number }> {
  try {
    const r = await backfillTssForAthlete(supabase, athleteId, {
      forceAll: true,
    });
    return { tssUpdated: r.updated, unscored: r.unscored, blocked: r.blocked };
  } catch (e) {
    console.warn(`[zonas.${etiqueta}] backfill`, e);
    return { tssUpdated: 0, unscored: 0, blocked: 0 };
  }
}

const AVISO_FTP_SIN_PESO =
  "Tu FTP no se ha enviado: tu entrenador planifica en W/kg y no tenemos tu peso. Añádelo en «Mi semana».";

export async function saveAthletePhysiology(
  _prev: SaveResult | null,
  formData: FormData,
): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const escrito: UmbralesEnPantalla = {
    ftpWatts: parsePositiveInt(formData.get("ftp_watts") as string | null),
    thresholdPaceSPerKm: parseMmSs(
      formData.get("threshold_pace") as string | null,
    ),
    cssSwimSPer100m: parseMmSs(formData.get("css_swim") as string | null),
  };
  const thresholdHr = parsePositiveInt(
    formData.get("threshold_hr") as string | null,
  );
  const maxHr = parsePositiveInt(formData.get("max_hr") as string | null);

  // Rangos plausibles: nada imposible llega ni a la base ni al entrenador.
  const implausible = validarFisiologia({
    ftpWatts: escrito.ftpWatts,
    thresholdPaceSPerKm: escrito.thresholdPaceSPerKm,
    cssSwimSPer100m: escrito.cssSwimSPer100m,
    thresholdHr,
    maxHr,
  });
  if (implausible) return { ok: false, error: implausible };

  const { data: before, error: readError } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr")
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.save] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }
  const vigente = await leerVigente(supabase, athlete, before?.ftp_watts ?? null);
  if (!vigente) return { ok: false, error: LECTURA_PREVIA_FALLIDA };

  const { propuestas, ftpSinPeso } = buildThresholdProposals({
    escrito,
    vigente,
    bodyWeightKg: extractBodyWeightKg(athlete),
  });

  // 1. La FC, que es suya. Upsert PARCIAL: solo sus dos columnas.
  const fcCambia =
    thresholdHr !== (before?.threshold_hr ?? null) ||
    maxHr !== (before?.max_hr ?? null);
  if (fcCambia) {
    const { error } = await supabase.from("athlete_physiology").upsert(
      {
        athlete_id: athlete.id,
        threshold_hr: thresholdHr,
        max_hr: maxHr,
        updated_by: athlete.user_id,
      },
      { onConflict: "athlete_id" },
    );
    if (error) {
      console.error("[zonas.save] upsert", error);
      return { ok: false, error: error.message };
    }
  }

  // 2. El umbral, que es del entrenador: se propone.
  const { enviadas, fallo } = await enviarPropuestas(
    supabase,
    athlete,
    propuestas,
    "athlete_zones",
  );

  // 3. La FC umbral es el denominador del hrTSS: si cambió, el TSS también.
  const tss = fcCambia
    ? await recalcularTss(supabase, athlete.id, "save")
    : { tssUpdated: 0, unscored: 0, blocked: 0 };

  revalidatePath("/zonas");
  revalidatePath("/actividades");
  // La carga (la PMC) vive en Analítica desde el 14-nov.
  revalidatePath("/analitica");
  revalidatePath("/");

  if (fallo) {
    return {
      ok: false,
      error: fcCambia ? `${fallo} Tu frecuencia cardiaca sí se ha guardado.` : fallo,
    };
  }

  return {
    ok: true,
    ...tss,
    tssRecalculado: fcCambia,
    propuestas: enviadas,
    avisos: ftpSinPeso ? [AVISO_FTP_SIN_PESO] : [],
  };
}

/**
 * Aplica el pulso máximo estimado del histórico, y con él el pulso de umbral.
 *
 * No pasa por las propuestas: la FC no tiene contraparte en
 * `athlete_thresholds`. SÍ recalcula TSS: `threshold_hr` es el denominador
 * del hrTSS (`IF = avgHr / thresholdHr`, ver `lib/actividades/metrics.ts`); para un
 * atleta sin potenciómetro y sin umbral de ritmo es lo ÚNICO que hace que su
 * carga exista.
 *
 * `thresholdHr` es opcional a propósito: el atleta puede guardar solo su
 * máximo (un dato medido) sin adoptar el umbral (una estimación).
 */
export async function applyEstimatedMaxHr(
  maxHr: number,
  thresholdHr: number | null,
): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  if (!Number.isFinite(maxHr) || maxHr <= 0) {
    return { ok: false, error: "Pulso máximo estimado inválido." };
  }
  if (
    thresholdHr != null &&
    (!Number.isFinite(thresholdHr) || thresholdHr <= 0 || thresholdHr >= maxHr)
  ) {
    // Un umbral por encima del máximo es imposible por definición: si llega
    // aquí, algo se ha roto aguas arriba y es mejor parar que persistirlo.
    return { ok: false, error: "Pulso de umbral estimado inválido." };
  }

  const { data: current, error: readError } = await supabase
    .from("athlete_physiology")
    .select("threshold_hr")
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.applyEstimatedMaxHr] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }

  // Upsert PARCIAL: solo la FC. El umbral (FTP, ritmo, CSS) no es de esta
  // acción ni del atleta.
  const { error } = await supabase.from("athlete_physiology").upsert(
    {
      athlete_id: athlete.id,
      // Si el atleta solo adopta el máximo, se respeta el umbral que ya tenía.
      threshold_hr: thresholdHr ?? current?.threshold_hr ?? null,
      max_hr: Math.round(maxHr),
      updated_by: athlete.user_id,
    },
    { onConflict: "athlete_id" },
  );

  if (error) {
    console.error("[zonas.applyEstimatedMaxHr] upsert", error);
    return { ok: false, error: error.message };
  }

  const tss = await recalcularTss(supabase, athlete.id, "applyEstimatedMaxHr");

  revalidatePath("/zonas");
  revalidatePath("/ajustes");
  revalidatePath("/analitica");
  revalidatePath("/actividades");
  revalidatePath("/");

  return { ok: true, ...tss, tssRecalculado: true, propuestas: [], avisos: [] };
}

/**
 * PROPONE al entrenador el FTP sugerido por el modelo PDC (mFTP).
 *
 * Ya no escribe `athlete_physiology.ftp_watts`: el FTP es del entrenador. Si
 * lo adopta, su guardado lo espeja a physiology y recalcula el TSS.
 */
export async function applyModeledFtp(mFtp: number): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  if (!Number.isFinite(mFtp) || mFtp <= 0) {
    return { ok: false, error: "FTP modelado inválido." };
  }
  const ftp = Math.round(mFtp);

  const { data: current, error: readError } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts")
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.applyModeledFtp] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }
  const vigente = await leerVigente(supabase, athlete, current?.ftp_watts ?? null);
  if (!vigente) return { ok: false, error: LECTURA_PREVIA_FALLIDA };

  const { propuestas, ftpSinPeso } = buildThresholdProposals({
    escrito: { ftpWatts: ftp, thresholdPaceSPerKm: null, cssSwimSPer100m: null },
    vigente,
    bodyWeightKg: extractBodyWeightKg(athlete),
  });
  if (ftpSinPeso) return { ok: false, error: AVISO_FTP_SIN_PESO };

  const { enviadas, fallo } = await enviarPropuestas(
    supabase,
    athlete,
    propuestas,
    "athlete_modeled_ftp",
  );
  if (fallo) return { ok: false, error: fallo };

  revalidatePath("/zonas");

  return {
    ok: true,
    tssUpdated: 0,
    unscored: 0,
    blocked: 0,
    tssRecalculado: false,
    propuestas: enviadas,
    avisos: [],
  };
}

/**
 * RETIRA la propuesta de umbral pendiente de una disciplina (N-02: antes no
 * había salida). Llama a `athlete_retirar_propuesta_umbral`
 * (`supabase/migrations/20261108140000_*`), que el dueño aplica en la base.
 */
export async function retirarPropuestaDeUmbral(
  disciplineId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  if (![1, 2, 3].includes(disciplineId)) return { ok: false, error: "Disciplina no válida." };
  // La RPC es nueva y aún no está en los tipos generados.
  const { error } = await (supabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  }).rpc("athlete_retirar_propuesta_umbral", { p_athlete_id: athlete.id, p_discipline_id: disciplineId });
  if (error) {
    console.error("[zonas.retirar]", error);
    return { ok: false, error: "No hemos podido retirar la propuesta. Inténtalo de nuevo en un rato." };
  }
  revalidatePath("/zonas");
  return { ok: true };
}
