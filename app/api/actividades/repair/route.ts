import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { reEmparejarActividades } from "@/lib/actividades/emparejar";

/**
 * POST /api/actividades/repair
 *
 * Vuelve a pedir el emparejado persistente de las ACTIVIDADES del atleta (las
 * de intervals.icu: `reEmparejarActividades`, lib/actividades) con sus
 * sesiones. Útil cuando la actividad llegó antes que la sesión, o cuando se
 * movieron sesiones. Las funciones de la base son SECURITY DEFINER y nunca
 * pisan un emparejado a mano, así que se puede lanzar sin miedo.
 *
 * Body (opcional): { activity_ids?: (string | number)[] } — ids canónicos.
 *   - Sin él: todas las actividades no manuales del atleta.
 *   - Con él: solo esas (con RLS y la guarda de `manual_pair`).
 *
 * Respuesta: { repaired, failed }. (La muestra `sample` que devolvía no la
 * leía nadie — `components/actividades/repair-button.tsx` solo usa los recuentos.)
 */
export async function POST(request: NextRequest) {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  let activityIds: string[] | undefined;
  try {
    const body = (await request.json().catch(() => null)) as
      | { activity_ids?: unknown }
      | null;
    if (body && Array.isArray(body.activity_ids)) {
      activityIds = body.activity_ids
        .map((v) => (typeof v === "number" || typeof v === "string" ? String(v) : ""))
        .filter((s) => /^i\d+$/.test(s));
    }
  } catch {
    // ignore body parse errors – fall through to "repair all"
  }

  const r = await reEmparejarActividades(supabase, athlete.id, activityIds);
  if (!r.ok) {
    console.error("[actividades.repair] list", r.error);
    return NextResponse.json({ ok: false, error: r.error }, { status: 500 });
  }

  if (r.repaired > 0) {
    revalidatePath("/actividades");
    revalidatePath("/calendario");
  }
  return NextResponse.json({ ok: true, repaired: r.repaired, failed: r.failed });
}
