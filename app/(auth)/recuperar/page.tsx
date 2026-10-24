"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Mail, TriangleAlert } from "lucide-react";

import { recuperarAction } from "../actions";
import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** `/recuperar` — «He olvidado mi contraseña» (y pedir otro enlace si caducó). */
export default function RecuperarPage() {
  const [state, action] = useActionState(recuperarAction, {});

  if (state?.enviado) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Mira tu correo</h1>
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          Si hay una cuenta con ese email, te hemos enviado un enlace para poner tu contraseña.
        </p>
        <Link href="/login" className="-my-3 inline-flex min-h-11 items-center py-3 text-sm font-medium text-[color:var(--color-brand)]">
          Volver
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--color-fg)]">Recuperar contraseña</h1>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-[color:var(--color-fg)]">Email</span>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[color:var(--color-fg-subtle)]"
            aria-hidden
          />
          <input name="email" type="email" required autoComplete="email" className={cn(inputClassName, "pl-9 pr-3")} />
        </div>
      </label>
      {state?.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-3 py-2 text-sm text-[color:var(--color-danger)]"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.error}</span>
        </div>
      )}
      <Button type="submit" variant="brand" size="lg" formAware className="w-full">
        Enviarme el enlace
      </Button>
      <Link href="/login" className="-my-3 inline-flex min-h-11 items-center py-3 text-sm font-medium text-[color:var(--color-brand)]">
        Volver
      </Link>
    </form>
  );
}
