"use server";

import { revalidatePath } from "next/cache";

import { logAssignment, type AssignmentStatus } from "@/lib/athlete/queries";

/**
 * Cambia el estado de una asignación (vía RPC athlete_log_assignment) y
 * refresca las rutas que lo muestran.
 */
export async function updateAssignmentStatus(
  formData: FormData,
): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as AssignmentStatus;
  const feedback = formData.get("feedback");

  if (!id || !["planned", "completed", "skipped"].includes(status)) return;

  const res = await logAssignment(
    id,
    status,
    typeof feedback === "string" && feedback.trim() ? feedback.trim() : null,
  );
  if (!res.ok) {
    console.error("[updateAssignmentStatus]", res.error);
    return;
  }
  revalidatePath("/");
  revalidatePath("/calendario");
}
