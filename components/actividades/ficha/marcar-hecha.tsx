"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";

import { updateAssignmentStatus } from "@/app/(app)/actions";
import { buttonClassName } from "@/components/ui/button-clases";

import s from "./ficha.module.css";

/**
 * «Marcar como hecha»: la misma acción de servidor que el botón de Hoy
 * (`updateAssignmentStatus`). Al guardarse, se va al día, donde la sesión ya
 * sale hecha («Sin datos del reloj»). Si falla, lo dice encima del botón y no
 * se mueve de aquí.
 */
export function MarcarComoHecha({ id, alTerminar }: { id: string; alTerminar: string }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const marcar = () =>
    empezar(async () => {
      setError(null);
      const fd = new FormData();
      fd.set("id", id);
      fd.set("status", "completed");
      const r = await updateAssignmentStatus(fd);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.replace(alTerminar);
    });

  return (
    <>
      {error ? (
        <p role="alert" className={s.errorDeAccion}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className={buttonClassName({ variant: "oro", size: "grande", className: "pulsable" })}
        onClick={marcar}
        disabled={pendiente}
        aria-busy={pendiente || undefined}
      >
        <Check aria-hidden className="size-5" />
        {pendiente ? "Marcando…" : "Marcar como hecha"}
      </button>
    </>
  );
}
