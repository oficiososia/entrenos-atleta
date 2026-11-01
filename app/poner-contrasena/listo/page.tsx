import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DescargarApp } from "@/components/pwa/descargar-app";
import { direccionPublica } from "@/lib/direccion-publica";
import { createClient } from "@/lib/supabase/server";

import { MarcoDelAlta } from "../../alta/marco";
import { GuardarEnlace } from "./guardar-enlace";

/**
 * `/poner-contrasena/listo` — lo que ve el atleta justo después de poner su
 * contraseña (`../actions.ts`), antes de entrar en la app.
 *
 * Existe porque el primer acceso fallaba por el final (25-oct): el enlace que
 * manda el entrenador sirve UNA vez, el atleta ponía su contraseña, entraba…
 * y al cerrar la pestaña no sabía volver: nadie le había dicho dónde estaba la
 * app. Aquí se le dice, con las dos salidas que tiene: instalarla en el móvil
 * (`DescargarApp`, que ya sabe hacerlo en Android y en iPhone) o guardar el
 * enlace; y con qué entra la próxima vez (su correo y la contraseña nueva).
 */

export const metadata: Metadata = { title: "Ya tienes acceso", robots: { index: false, follow: false } };

export default async function ListoPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const url = await direccionPublica();
  const email = data.user.email ?? null;

  return (
    <MarcoDelAlta>
      <div className="flex flex-col gap-8 pt-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Ya tienes acceso</h1>
          <p className="text-[color:var(--color-fg-muted)]">
            Tu contraseña está guardada. Antes de entrar, quédate con la app para volver cuando quieras: el enlace
            con el que has llegado aquí ya no sirve.
          </p>
        </div>

        <section className="flex flex-col gap-3" aria-labelledby="paso-instalar">
          <h2 id="paso-instalar" className="text-sm font-semibold">
            1 · Instálala en tu móvil
          </h2>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Se queda como una app más en tu pantalla de inicio y te llegan los avisos de entrenos y los mensajes de tu entrenador.
          </p>
          <div className="overflow-hidden rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] empty:hidden">
            <DescargarApp variante="fila" />
          </div>
          {/* Lo que el botón no puede arreglar: desde WhatsApp o el correo se abre
              su navegador interno, que no instala nada; y en el ordenador no hay
              botón (`queHaceDescargar` → «nada»). */}
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            ¿No te sale o no funciona? Si lo has abierto desde WhatsApp o el correo, copia el enlace de abajo y
            ábrelo en <span className="font-medium text-[color:var(--color-fg)]">Safari</span> (iPhone) o{" "}
            <span className="font-medium text-[color:var(--color-fg)]">Chrome</span> (Android). Desde el ordenador,
            ábrelo en tu móvil.
          </p>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="paso-enlace">
          <h2 id="paso-enlace" className="text-sm font-semibold">
            2 · O guarda el enlace
          </h2>
          <GuardarEnlace url={url} />
        </section>

        <section className="flex flex-col gap-1 rounded-md bg-[color:var(--color-surface-2)] p-4 text-sm">
          <h2 className="font-semibold">Para entrar la próxima vez</h2>
          <p className="text-[color:var(--color-fg-muted)]">
            {email ? (
              <>
                Tu correo <span className="font-medium text-[color:var(--color-fg)]">{email}</span> y la contraseña
                que acabas de poner.
              </>
            ) : (
              "Tu correo y la contraseña que acabas de poner."
            )}
          </p>
        </section>

        <Link
          href="/"
          className="inline-flex h-12 items-center justify-center rounded-md bg-[color:var(--color-brand-solid)] px-6 text-base font-medium text-[color:var(--color-brand-fg)] pulsable"
        >
          Entrar en la app
        </Link>
      </div>
    </MarcoDelAlta>
  );
}
