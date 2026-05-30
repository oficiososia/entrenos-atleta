"use server";

import { revalidatePath } from "next/cache";

import {
  logAssignment,
  type AssignmentStatus,
  type AthleteFeeling,
} from "@/lib/athlete/queries";

const VALID_FEELING: AthleteFeeling[] = [
  "very_bad",
  "bad",
  "normal",
  "good",
  "very_good",
];

function parseFeeling(value: FormDataEntryValue | null): AthleteFeeling | null {
  if (typeof value !== "string" || !value) return null;
  return VALID_FEELING.includes(value as AthleteFeeling)
    ? (value as AthleteFeeling)
    : null;
}

function parseRpe(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !value) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10) return null;
  return Math.round(n);
}

export async function updateAssignmentStatus(
  formData: FormData,
): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as AssignmentStatus;

  if (!id || !["planned", "completed", "skipped"].includes(status)) return;

  const res = await logAssignment(id, { status });
  if (!res.ok) console.error("[updateAssignmentStatus]", res.error);
  revalidatePath("/");
  revalidatePath("/calendario");
}

export async function saveAssignmentFeedback(
  formData: FormData,
): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const feedbackRaw = formData.get("feedback");
  const feedback =
    typeof feedbackRaw === "string" ? feedbackRaw.trim() : null;
  const rpe = parseRpe(formData.get("rpe"));
  const feeling = parseFeeling(formData.get("feeling"));

  // Si todos vacíos no hacemos nada
  if (!feedback && rpe == null && feeling == null) return;

  const res = await logAssignment(id, {
    feedback: feedback != null ? feedback : null,
    rpe,
    feeling,
  });
  if (!res.ok) console.error("[saveAssignmentFeedback]", res.error);
  revalidatePath("/");
  revalidatePath("/calendario");
}
