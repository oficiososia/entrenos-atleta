"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Lock, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { ponerContrasenaAction } from "./actions";

type Fase = "comprobando" | "lista" | "caducado";

/**
 * La sesión llega de dos formas (`lib/supabase/enlace-de-correo.ts`): ya en
 * las cookies (la abrió `/auth/confirm`) o en el `#fragmento` del enlace de la
 * plantilla por defecto de la invitación, que se recoge aquí y se borra de la
 * barra de direcciones.
 */
export function PonerContrasena({ caducado }: { caducado: boolean }) {
  const [fase, setFase] = useState<Fase>(caducado ? "caducado" : "comprobando");
  const [state, action] = useActionState(ponerContrasenaAction, {});

  useEffect(() => {
    if (caducado) return;
    let vivo = true;
    (async () => {
      const supabase = createClient();
      const h = new URLSearchParams(window.location.hash.slice(1));
      if (window.location.hash) history.replaceState(null, "", window.location.pathname);
      const access = h.get("access_token");
      const refresh = h.get("refresh_token");
      if (access && refresh) {
        const { error } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
        if (error && vivo) return setFase("caducado");
      }
      const { data } = await supabase.auth.getUser();
      if (vivo) setFase(data.user ? "lista" : "caducado");
    })();
    return () => {
      vivo = false;
    };
  }, [caducado]);

  if (fase === "comprobando") return <div className="pt-10" aria-busy="true" />;

  if (fase === "caducado") {
    return (
      <div className="flex flex-col gap-4 pt-8">
        <h1 className="text-2xl font-bold tracking-tight">Este enlace ya no vale.</h1>
        <p className="text-[color:var(--color-fg-muted)]">Pídele otro a tu entrenador.</p>
        <Link
          href="/recuperar"
          className="inline-flex h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium pulsable"
        >
          Pedirlo por correo
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5 pt-8">
      <h1 className="text-2xl font-bold tracking-tight">Pon tu contraseña</h1>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Contraseña</span>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[color:var(--color-fg-subtle)]"
            aria-hidden
          />
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className={cn(inputClassName, "pl-9 pr-3")}
            // El aviso del navegador sale en el idioma del móvil, y a veces en
            // inglés: lo decimos nosotros, igual en todos (24-oct, Alejandro
            // puso 7 y no lo vio).
            onInvalid={(e) =>
              e.currentTarget.setCustomValidity(
                e.currentTarget.validity.valueMissing
                  ? "Escribe tu contraseña."
                  : "Tiene que tener al menos 8 caracteres.",
              )
            }
            onInput={(e) => e.currentTarget.setCustomValidity("")}
          />
        </div>
        <span className="text-[color:var(--color-fg-muted)]">Mínimo 8 caracteres</span>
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
        Guardar y entrar
      </Button>
    </form>
  );
}
