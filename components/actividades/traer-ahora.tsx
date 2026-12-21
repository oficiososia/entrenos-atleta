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
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import { fraseTraer, hayNuevas } from "@/lib/intervals-icu/traer-al-momento";

export function TraerAhora() {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();

  function traer() {
    empezar(async () => {
      try {
        const r = await traerMisActividades(true);
        // Éxito solo si ha entrado algo; el fallo, en rojo; lo demás («ya lo
        // tenías todo», «prueba en un minuto»…) es un aviso neutro.
        const frase = fraseTraer(r);
        if (r.resultado === "error") toast.error(frase);
        else if (hayNuevas(r)) toast.success(frase);
        else toast(frase);
        if (hayNuevas(r)) router.refresh();
      } catch {
        toast.error("No se ha podido conectar", {
          description: "Comprueba tu conexión.",
          action: { label: "Reintentar", onClick: traer },
        });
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
