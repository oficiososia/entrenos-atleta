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
        toast.error("No se han podido emparejar", { description: payload?.error ?? "Inténtalo otra vez en un momento." });
        return;
      }
      const repaired = payload.repaired ?? 0;
      const failed = payload.failed ?? 0;
      if (failed > 0) {
        toast.warning("Emparejadas en parte", {
          description: `${repaired} vuelven a estar con su sesión; ${failed} no se han podido emparejar.`,
        });
      } else {
        toast.success("Actividades emparejadas", { description: `${repaired} vuelven a estar con su sesión.` });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error("No se han podido emparejar", { description: msg });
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
      // Sin relleno lateral: es un enlace y su texto alinea con el titular
      // (B-22; a 320 quedaba sangrado 12 px). La diana de 44 sigue (`sm`).
      className="px-0 text-[color:var(--color-fg-muted)]"
    >
      Volver a emparejar
    </Button>
  );
}
