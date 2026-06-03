"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ResyncStreamsButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onClick() {
    setLoading(true);
    try {
      const res = await fetch("/api/strava/resync-streams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 50 }),
      });
      const payload = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            synced?: number;
            failed?: number;
            skipped?: number;
            total?: number;
            error?: string;
          }
        | null;
      if (!res.ok || !payload?.ok) {
        toast.error(payload?.error ?? "No se pudo actualizar los streams.");
        return;
      }
      const synced = payload.synced ?? 0;
      const failed = payload.failed ?? 0;
      const skipped = payload.skipped ?? 0;
      if (failed > 0 || skipped > 0) {
        toast.warning(
          `Streams actualizados: ${synced}${failed > 0 ? ` · ${failed} con error` : ""}${skipped > 0 ? ` · ${skipped} omitidas` : ""}.`,
        );
      } else {
        toast.success(
          synced === 0
            ? "No había actividades pendientes de actualizar."
            : `${synced} actividad${synced === 1 ? "" : "es"} actualizada${synced === 1 ? "" : "s"} con streams de 1s.`,
        );
      }
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={loading}
      onClick={onClick}
    >
      <RefreshCcw className="size-4" aria-hidden />
      {loading ? "Actualizando..." : "Actualizar streams"}
    </Button>
  );
}
