import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";

/**
 * POST /api/strava/activity/[id]/sync
 * Trae el detalle + zones + streams de una actividad concreta y los persiste.
 * Pensado para llamarlo al abrir la página de detalle cuando aún no hay datos.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireUser();
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ ok: false, error: "bad id" }, { status: 400 });
  }

  const result = await fetchAndStoreActivityDetail(numericId);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 502 },
    );
  }
  return NextResponse.redirect(new URL(`/strava/actividad/${numericId}`, request.url));
}
