"use client";

import { useCallback, type ReactNode } from "react";
import { toast } from "sonner";

import type { AssignmentActionResult } from "@/app/(app)/actions";

/**
 * Frontera de cliente MÍNIMA para los formularios que escriben sobre una
 * asignación (estado y feedback).
 *
 * Existe por una razón concreta: `updateAssignmentStatus` y
 * `saveAssignmentFeedback` ya no devuelven `void`, y un `<form action={…}>`
 * nativo descarta el valor devuelto — que es justo el problema que había antes
 * (el atleta marcaba "hecho", la RPC fallaba y la pantalla no decía nada).
 * Aquí se espera el resultado y se pinta el fallo con `sonner`, el mismo
 * mecanismo que ya usa `repair-button`.
 *
 * Es un envoltorio, no un sustituto: la `<form>` y los `<button type="submit">`
 * siguen siendo elementos nativos, así que se conservan el submitter
 * (`name`/`value` de cada botón), el envío sin JS y el `pending` que
 * `Button formAware` lee de `useFormStatus`. Los hijos los sigue renderizando
 * el servidor.
 *
 * `action` viaja como prop desde componentes de servidor: una server action es
 * una referencia serializable, así que ni `_shared.tsx` ni la ficha de la sesión
 * tienen que volverse cliente enteros.
 */
export function AssignmentActionForm({
  action,
  className,
  successMessage,
  onSuccess,
  children,
}: {
  action: (formData: FormData) => Promise<AssignmentActionResult>;
  className?: string;
  /** Confirmación discreta. Si se omite no se muestra nada al acertar. */
  successMessage?: string;
  /** Solo se ejecuta si la escritura fue bien (p. ej. cerrar el editor). */
  onSuccess?: () => void;
  children: ReactNode;
}) {
  const handleSubmit = useCallback(
    async (formData: FormData) => {
      let result: AssignmentActionResult;
      try {
        result = await action(formData);
      } catch (e) {
        // Red caída o server action que revienta: sin esto la promesa quedaría
        // rechazada en silencio y volveríamos al fallo mudo del principio.
        console.error("[AssignmentActionForm]", e);
        toast.error("No se ha podido guardar", { description: "Comprueba tu conexión e inténtalo otra vez." });
        return;
      }

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      // «Saltar» no pedía nada y no se podía deshacer a la vista (QA 8-nov, N-07):
      // un aviso con «Deshacer» vuelve la sesión a pendiente, como «Reabrir».
      if (formData.get("status") === "skipped" && formData.get("id")) {
        const id = String(formData.get("id"));
        toast("Sesión saltada", {
          duration: 8000,
          action: {
            label: "Deshacer",
            onClick: () => {
              const f = new FormData();
              f.set("id", id);
              f.set("status", "planned");
              void action(f).then((r) => {
                if (!r.ok) toast.error(r.error);
              });
            },
          },
        });
      } else if (successMessage) toast.success(successMessage);
      onSuccess?.();
    },
    [action, successMessage, onSuccess],
  );

  return (
    <form action={handleSubmit} className={className}>
      {children}
    </form>
  );
}
