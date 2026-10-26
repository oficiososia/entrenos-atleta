"use client";

/**
 * «Traer ahora», en Actividades: le pide a la app del entrenador lo que el
 * atleta ha entrenado estos días (`traerMisActividades`, a mano) sin esperar al
 * cron, dice cuántos entrenos nuevos han entrado y, si hay alguno, refresca la
 * pantalla. Es LA traída a mano de la app (hasta el 26-oct había otra, «Traer
 * mis entrenos», escondida en Integraciones y por otra ruta; se retiró).
 *
 * Solo se pinta con intervals.icu conectado (lo decide la página).
 */

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import { fraseTraer, hayNuevas } from "@/lib/intervals-icu/traer-al-momento";

export function TraerAhora() {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, empezar] = useTransition();

  function traer() {
    empezar(async () => {
      try {
        const r = await traerMisActividades(true);
        toast.show(fraseTraer(r));
        if (hayNuevas(r)) router.refresh();
      } catch {
        toast.show("No se ha podido conectar. Inténtalo de nuevo.");
      }
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={pendiente}
      onClick={traer}
      aria-label="Traer ahora tus entrenos de intervals.icu"
    >
      <Download className="size-4" aria-hidden />
      Traer ahora
    </Button>
  );
}
