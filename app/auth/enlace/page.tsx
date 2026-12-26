import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BotonDeEntrar } from "@/components/entrar/campo-de-entrar";
import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonSecundarioDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { leerEnlace } from "@/lib/supabase/enlace-de-correo";

import { entrarConElEnlaceAction } from "./actions";

/**
 * `/auth/enlace?token_hash=…&type=invite|recovery` — el ENLACE DE ACCESO que
 * el entrenador copia en su app y le manda al atleta (WhatsApp), sin correo
 * (Edge Function `acceso-atleta` de entrenos-online). Un botón y nada más:
 * el token se gasta AL PULSAR (`./actions.ts`), no al abrir, porque WhatsApp
 * y los escáneres abren el enlace para la vista previa y lo gastarían antes
 * que el atleta (por eso no va a `/auth/confirm`, que verifica al abrir).
 * Luego sigue a `/poner-contrasena`. Fuera de `(auth)` y de `(app)`, con la
 * pantalla de Entrar (23-dic-2026): el icono, el titular y el botón.
 */

export const metadata: Metadata = {
  title: "Tu acceso",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function EnlaceDeAccesoPage({
  searchParams,
}: {
  searchParams: Busqueda;
}) {
  return (
    <PantallaDeEntrar>
      <Suspense fallback={<div aria-busy="true" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </PantallaDeEntrar>
  );
}

async function Contenido({ searchParams }: { searchParams: Busqueda }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const k of ["token_hash", "type"]) {
    const v = sp[k];
    if (typeof v === "string") q.set(k, v);
  }
  const enlace = leerEnlace(q);

  if (enlace.forma !== "token_hash") {
    return (
      <>
        <MarcaDeEntrar />
        <TituloDeEntrar titulo="Este enlace no vale.">Pídele otro a tu entrenador.</TituloDeEntrar>
        <BotoneraDeEntrar>
          <Link href="/login" transitionTypes={IR_AL_DETALLE} className={botonSecundarioDeEntrar}>
            Ya tengo contraseña
          </Link>
        </BotoneraDeEntrar>
      </>
    );
  }

  return (
    <>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Tu acceso a Nexo">
        Tu entrenador ya te ha dado de alta. Solo falta que pongas tu contraseña.
      </TituloDeEntrar>
      <form action={entrarConElEnlaceAction} className={styles.form}>
        <input type="hidden" name="token_hash" value={enlace.tokenHash} />
        <input type="hidden" name="type" value={enlace.tipo} />
        <BotonDeEntrar enviando="Abriendo…">Poner mi contraseña</BotonDeEntrar>
      </form>
    </>
  );
}
