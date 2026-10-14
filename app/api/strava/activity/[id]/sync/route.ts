import { NextResponse, type NextRequest } from "next/server";

import { esIdTp } from "@/lib/actividades/fusion";
import { requireUser } from "@/lib/auth";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";

/**
 * POST /api/strava/activity/[id]/sync
 * Trae el detalle + zones + streams de una actividad concreta y los persiste.
 * Pensado para llamarlo al abrir la página de detalle cuando aún no hay datos.
 *
 * Solo vale el id de Strava (dígitos). Una sesión de TrainingPeaks (`tp-…`) no
 * tiene detalle que traer —solo trae el resumen— y la de intervals.icu (`i…`)
 * se trae por otro camino: las dos son un 400, la primera con su motivo.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireUser();
  const { id } = await params;
  if (esIdTp(id)) {
    return NextResponse.json(
      { ok: false, error: "Una sesión de TrainingPeaks no tiene detalle que sincronizar." },
      { status: 400 },
    );
  }
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ ok: false, error: "bad id" }, { status: 400 });
  }
  const numericId = Number(id);

  const result = await fetchAndStoreActivityDetail(numericId);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 502 },
    );
  }
  return NextResponse.redirect(new URL(`/strava/actividad/${numericId}`, request.url));
}
