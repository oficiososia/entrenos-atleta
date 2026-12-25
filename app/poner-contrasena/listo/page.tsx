import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import {
  BotoneraDeEntrar,
  HechoDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { buttonClassName } from "@/components/ui/button-clases";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { direccionPublica } from "@/lib/direccion-publica";
import { createClient } from "@/lib/supabase/server";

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
 *
 * Con las pantallas de Entrar (23-dic-2026): el check verde, tres tarjetas y
 * «Entrar en la app», que da paso a Hoy con un fundido.
 */

export const metadata: Metadata = { title: "Ya tienes acceso", robots: { index: false, follow: false } };

export default async function ListoPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const url = await direccionPublica();
  const email = data.user.email ?? null;

  return (
    <PantallaDeEntrar>
      <HechoDeEntrar />
      <TituloDeEntrar titulo="Ya tienes acceso">
        Tu contraseña está guardada. Antes de entrar, quédate con la app: el enlace con el que has llegado aquí ya
        no sirve.
      </TituloDeEntrar>

      <div className={`${styles.form} ${styles.formJunto}`}>
        <section className={`${styles.tarjeta} ${styles.tarjetaHueco}`} aria-labelledby="paso-instalar">
          <div>
            <h2 id="paso-instalar">Instálala en tu móvil</h2>
            <p>
              Se queda como una app más en tu pantalla de inicio y te llegan los avisos de entrenos y los mensajes de
              tu entrenador.
            </p>
          </div>
          <div className={styles.filaDentro}>
            <DescargarApp variante="fila" />
          </div>
          {/* Lo que el botón no puede arreglar: desde WhatsApp o el correo se abre
              su navegador interno, que no instala nada; y en el ordenador no hay
              botón (`queHaceDescargar` → «nada»). */}
          <p>
            ¿No te sale o no funciona? Si lo has abierto desde WhatsApp o el correo, copia el enlace de abajo y ábrelo
            en <b>Safari</b> (iPhone) o <b>Chrome</b> (Android). Desde el ordenador, ábrelo en tu móvil.
          </p>
        </section>

        <section className={`${styles.tarjeta} ${styles.tarjetaHueco}`} aria-labelledby="paso-enlace">
          <h2 id="paso-enlace">O guarda el enlace</h2>
          <GuardarEnlace url={url} />
        </section>

        <section className={styles.tarjeta} aria-labelledby="proxima-vez">
          <h2 id="proxima-vez">Para entrar la próxima vez</h2>
          <p>
            {email ? (
              <>
                Tu correo <b translate="no">{email}</b> y la contraseña que acabas de poner.
              </>
            ) : (
              "Tu correo y la contraseña que acabas de poner."
            )}
          </p>
        </section>
      </div>

      <BotoneraDeEntrar>
        <Link href="/" className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}>
          Entrar en la app
        </Link>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
