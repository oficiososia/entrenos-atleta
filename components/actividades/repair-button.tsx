"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * «Volver a emparejar», en la cabecera de Actividades: una acción de
 * mantenimiento que casi nunca hace falta, así que va como terciario discreto
 * (texto subrayado, sin icono ni borde) y no compite con «Traer ahora».
 */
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
      variant="tertiary"
      size="sm"
      loading={loading}
      onClick={onClick}
      className="text-[color:var(--color-fg-muted)]"
    >
      Volver a emparejar
    </Button>
  );
}
