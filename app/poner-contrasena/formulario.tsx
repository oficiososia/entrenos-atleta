"use client";

import { useActionState, useEffect, useState } from "react";

import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

import { ponerContrasenaAction } from "./actions";

type Fase = "comprobando" | "lista" | "caducado";

/**
 * La sesión llega de dos formas (`lib/supabase/enlace-de-correo.ts`): ya en
 * las cookies (la abrió `/auth/confirm`) o en el `#fragmento` del enlace de la
 * plantilla por defecto de la invitación, que se recoge aquí y se borra de la
 * barra de direcciones. Como en `/login`: el campo sin
 * icono dentro y el error en una línea bajo él.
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

  if (fase === "comprobando") return <div aria-busy="true" />;

  if (fase === "caducado") {
    return (
      <>
        <TituloDeEntrada titulo="Este enlace ya no vale." />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">Pídele otro a tu entrenador.</p>
          <EnlaceDeEntrada href="/recuperar" variante="outline">
            Pedirlo por correo
          </EnlaceDeEntrada>
        </TarjetaDeEntrada>
      </>
    );
  }

  return (
    <>
      <TituloDeEntrada titulo="Pon tu contraseña" />
      <TarjetaDeEntrada>
        <form action={action} className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--fs-4)] font-semibold">Contraseña</span>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              className={inputClassName}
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
            <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Mínimo 8 caracteres</span>
          </label>
          {state?.error && (
            <p role="alert" className="-mt-2 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
              {state.error}
            </p>
          )}
          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Guardar y entrar
          </Button>
        </form>
      </TarjetaDeEntrada>
    </>
  );
}
