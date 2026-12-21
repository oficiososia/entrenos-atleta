"use client";

import { LIMITE_CONTRASENA, LIMITE_EMAIL } from "@/lib/athlete/limites";
import Link from "next/link";
import { useActionState } from "react";

import { loginAction } from "../actions";
import { TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { inputClassName } from "@/components/ui/input";

const initial: { error?: string; email?: string } = {};

/**
 * `/login`. El titular sobre el cielo y el formulario en vidrio con «Entrar»
 * en oro (Amanecer, 2-nov; el marco, `app/(auth)/layout.tsx`). Del 28-oct se
 * queda: campos sin icono dentro, el error en una línea bajo los campos y
 * «He olvidado mi contraseña» como terciario.
 */
export default function LoginPage() {
  const [state, action] = useActionState(loginAction, initial);

  return (
    <>
      <TituloDeEntrada titulo="Inicia sesión" />

      <TarjetaDeEntrada>
        <form action={action} className="flex flex-col gap-5">
          <Field
            label="Email"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={LIMITE_EMAIL}
            // Tras un intento fallido, el email sigue escrito: solo hay que repetir la contraseña.
            defaultValue={state?.email}
            key={state?.email ?? "vacio"}
          />

          <Field
            label="Contraseña"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            maxLength={LIMITE_CONTRASENA}
          />

          {state?.error && (
            <p role="alert" className="-mt-2 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
              {state.error}
            </p>
          )}

          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Entrar
          </Button>
        </form>

        {/* El texto a ras de la columna: el relleno del terciario sale hacia fuera. */}
        <Link
          href="/recuperar"
          className={buttonClassName({ variant: "tertiary", size: "sm", className: "-mx-3 -my-1 self-start" })}
        >
          He olvidado mi contraseña
        </Link>
      </TarjetaDeEntrada>
    </>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type: string;
  required?: boolean;
  autoComplete?: string;
  defaultValue?: string;
  maxLength?: number;
}

/** Etiqueta encima (14/600, a 6 px) y el campo del handoff (`inputClassName`: 48 de alto, 16 px). */
function Field({ label, name, type, required, autoComplete, defaultValue, maxLength }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        maxLength={maxLength}
        // Ni corrector ni mayúscula inicial en el email (revisión web-design-guidelines).
        spellCheck={type === "email" ? false : undefined}
        autoCapitalize={type === "email" ? "none" : undefined}
        className={inputClassName}
      />
    </label>
  );
}
