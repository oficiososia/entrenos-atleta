"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Lock, Mail, TriangleAlert } from "lucide-react";

import { loginAction } from "../actions";
import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const initial: { error?: string; email?: string } = {};

export default function LoginPage() {
  const [state, action] = useActionState(loginAction, initial);

  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--color-fg)]">
          Inicia sesión
        </h1>
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          Accede a tu plan de entrenos y a lo que has hecho.
        </p>
      </div>

      <Field
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        icon={Mail}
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
        Entrar
      </Button>

      <p className="text-sm text-[color:var(--color-fg-muted)]">
        <Link
          href="/recuperar"
          // La zona pulsable era de 18 px de alto: en un móvil es un objetivo
          // que se falla. `py-3 -my-3` la sube a 44 px SIN mover el texto de
          // sitio (el margen negativo devuelve el espacio que añade el
          // relleno), así la frase sigue leyéndose como una sola línea.
          className="-my-3 inline-flex min-h-11 items-center py-3 font-medium text-[color:var(--color-brand)] underline-offset-4 hover:underline"
        >
          He olvidado mi contraseña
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
  defaultValue?: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

function Field({ label, name, type, required, autoComplete, minLength, defaultValue, icon: Icon }: FieldProps) {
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
          defaultValue={defaultValue}
          // `pl-9` deja hueco al icono; tailwind-merge lo antepone al `px-3` de
          // `inputClassName`, que además impone los 44 px de alto y los 16 px de
          // fuente en móvil: por debajo de 16, iOS Safari hace zoom automático
          // al enfocar y descoloca la pantalla de acceso entera.
          className={cn(inputClassName, "pl-9 pr-3")}
        />
      </div>
    </label>
  );
}
