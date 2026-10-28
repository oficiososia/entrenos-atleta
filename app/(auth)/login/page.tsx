"use client";

import Link from "next/link";
import { useActionState } from "react";

import { loginAction } from "../actions";
import { Button, buttonClassName } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";

const initial: { error?: string; email?: string } = {};

/**
 * `/login`. Revisión de diseño del 28-oct: sin subtítulo de relleno, campos
 * del handoff sin icono dentro (un sobre en «Email» y un candado en
 * «Contraseña» no dicen nada que no diga la etiqueta), el error en una línea
 * de texto bajo los campos y «He olvidado mi contraseña» como terciario.
 */
export default function LoginPage() {
  const [state, action] = useActionState(loginAction, initial);

  return (
    <form action={action} className="flex flex-col gap-5">
      <h1 className="text-[length:var(--fs-8)] font-bold tracking-[-0.025em] text-[color:var(--color-fg)]">
        Inicia sesión
      </h1>

      <Field
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        // Tras un intento fallido, el email sigue escrito: solo hay que repetir la contraseña.
        defaultValue={state?.email}
        key={state?.email ?? "vacio"}
      />

      <Field label="Contraseña" name="password" type="password" required autoComplete="current-password" />

      {state?.error && (
        <p role="alert" className="-mt-2 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {state.error}
        </p>
      )}

      <Button type="submit" variant="brand" size="lg" formAware className="w-full">
        Entrar
      </Button>

      {/* El texto a ras de la columna: el relleno del terciario sale hacia fuera. */}
      <Link href="/recuperar" className={buttonClassName({ variant: "tertiary", size: "sm", className: "-mx-3 self-start" })}>
        He olvidado mi contraseña
      </Link>
    </form>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type: string;
  required?: boolean;
  autoComplete?: string;
  defaultValue?: string;
}

/** Etiqueta encima (14/600, a 6 px) y el campo del handoff (`inputClassName`: 48 de alto, 16 px). */
function Field({ label, name, type, required, autoComplete, defaultValue }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        className={inputClassName}
      />
    </label>
  );
}
