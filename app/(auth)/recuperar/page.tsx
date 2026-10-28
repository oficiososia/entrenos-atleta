"use client";

import Link from "next/link";
import { useActionState } from "react";

import { recuperarAction } from "../actions";
import { Button, buttonClassName } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";

/** El «Volver» a `/login`: terciario, con el texto a ras de la columna. */
const volver = buttonClassName({ variant: "tertiary", size: "sm", className: "-mx-3 self-start" });

/**
 * `/recuperar` — «He olvidado mi contraseña» (y pedir otro enlace si caducó).
 * La misma forma que `/login` (revisión del 28-oct): campo sin icono, error en
 * una línea de texto y «Volver» como terciario.
 */
export default function RecuperarPage() {
  const [state, action] = useActionState(recuperarAction, {});

  if (state?.enviado) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-[length:var(--fs-8)] font-bold tracking-[-0.025em]">Mira tu correo</h1>
        <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
          Si hay una cuenta con ese email, te hemos enviado un enlace para poner tu contraseña.
        </p>
        <Link href="/login" className={volver}>
          Volver
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <h1 className="text-[length:var(--fs-8)] font-bold tracking-[-0.025em] text-[color:var(--color-fg)]">
        Recuperar contraseña
      </h1>
      <label className="flex flex-col gap-1.5">
        <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">Email</span>
        <input name="email" type="email" required autoComplete="email" className={inputClassName} />
      </label>
      {state?.error && (
        <p role="alert" className="-mt-2 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {state.error}
        </p>
      )}
      <Button type="submit" variant="brand" size="lg" formAware className="w-full">
        Enviarme el enlace
      </Button>
      <Link href="/login" className={volver}>
        Volver
      </Link>
    </form>
  );
}
