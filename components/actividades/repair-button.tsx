"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function RepairButton() {
  const [loading, setLoading] = useState(false);

  async function onClick() {
    setLoading(true);
    try {
      const res = await fetch("/api/actividades/repair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; repaired?: number; failed?: number; error?: string }
        | null;
      if (!res.ok || !payload?.ok) {
        toast.error(payload?.error ?? "No se pudo emparejar.");
        return;
      }
      const repaired = payload.repaired ?? 0;
      const failed = payload.failed ?? 0;
      if (failed > 0) {
        toast.warning(
          `Re-emparejadas ${repaired} actividades · ${failed} con error.`,
        );
      } else {
        toast.success(`Re-emparejadas ${repaired} actividades.`);
      }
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
      <Link2 className="size-4" aria-hidden />
      Volver a emparejar
    </Button>
  );
}
