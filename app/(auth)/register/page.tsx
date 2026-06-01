"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Lock, Mail, TriangleAlert } from "lucide-react";

import { registerAction } from "../actions";
import { Button } from "@/components/ui/button";

const initial: { error?: string } = {};

export default function RegisterPage() {
  const [state, action] = useActionState(registerAction, initial);

  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--color-fg)]">
          Crea tu cuenta
        </h1>
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          Usa el mismo email que tu entrenador ha registrado para ti.
        </p>
      </div>

      <Field
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        icon={Mail}
      />

      <Field
        label="Contraseña"
        name="password"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
        icon={Lock}
      />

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
        Crear cuenta
      </Button>

      <p className="text-sm text-[color:var(--color-fg-muted)]">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="font-medium text-[color:var(--color-brand)] underline-offset-4 hover:underline"
        >
          Inicia sesión
        </Link>
      </p>
    </form>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type: string;
  required?: boolean;
  autoComplete?: string;
  minLength?: number;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

function Field({ label, name, type, required, autoComplete, minLength, icon: Icon }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-[color:var(--color-fg)]">{label}</span>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[color:var(--color-fg-subtle)]"
          aria-hidden
        />
        <input
          name={name}
          type={type}
          required={required}
          autoComplete={autoComplete}
          minLength={minLength}
          className="w-full rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2 pl-9 pr-3 text-sm text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)] transition-colors duration-150 focus:border-[color:var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-brand)]/30"
        />
      </div>
    </label>
  );
}
