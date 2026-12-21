"use client";

import { LIMITE_EMAIL } from "@/lib/athlete/limites";
import Link from "next/link";
import { useActionState } from "react";

import { recuperarAction } from "../actions";
import { TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { inputClassName } from "@/components/ui/input";

/** El «Volver» a `/login`: terciario, con el texto a ras de la columna. */
const volver = buttonClassName({ variant: "tertiary", size: "sm", className: "-mx-3 -my-1 self-start" });

/**
 * `/recuperar` — «He olvidado mi contraseña» (y pedir otro enlace si caducó).
 * La misma forma que `/login`: titular sobre el cielo, el campo en vidrio,
 * «Enviarme el enlace» en oro y «Volver» como terciario.
 */
export default function RecuperarPage() {
  const [state, action] = useActionState(recuperarAction, {});

  if (state?.enviado) {
    return (
      <>
        <TituloDeEntrada titulo="Mira tu correo" />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
            Si hay una cuenta con ese email, te hemos enviado un enlace para poner tu contraseña.
          </p>
          <Link href="/login" className={volver}>
            Volver
          </Link>
        </TarjetaDeEntrada>
      </>
    );
  }

  return (
    <>
      <TituloDeEntrada titulo="Recuperar contraseña" />
      <TarjetaDeEntrada>
        <form action={action} className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">Email</span>
            <input name="email" type="email" required autoComplete="email" spellCheck={false} autoCapitalize="none" maxLength={LIMITE_EMAIL} className={inputClassName} />
          </label>
          {state?.error && (
            <p role="alert" className="-mt-2 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
              {state.error}
            </p>
          )}
          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Enviarme el enlace
          </Button>
        </form>
        <Link href="/login" className={volver}>
          Volver
        </Link>
      </TarjetaDeEntrada>
    </>
  );
}
