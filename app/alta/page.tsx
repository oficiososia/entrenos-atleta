import type { Metadata } from "next";

import {
  BotoneraDeEntrar,
  EnlaceDeTexto,
  PantallaDeEntrar,
  PasosDeEntrar,
  TituloDeEntrar,
  VolverDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";

import { irAlCodigo } from "./actions";
import { FormularioDelCodigo } from "./formulario-del-codigo";

/**
 * `/alta` — para quien tiene el CÓDIGO y no el enlace: lo teclea y va a
 * `/alta/<código>`. Pública, sin sesión.
 *
 * Del boceto de Entrar (23-dic-2026): el paso 1 de 3 del alta. La acción
 * (`irAlCodigo`) y lo que recibe (`codigo`) no han cambiado. El boceto enseña
 * además el nombre del club al comprobar el código: hoy la comprobación solo
 * devuelve si el código vale, así que esa tarjeta no está.
 */

export const metadata: Metadata = { title: "Alta", robots: { index: false, follow: false } };

export default async function AltaPage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; error?: string }>;
}) {
  const { codigo, error } = await searchParams;
  const noExiste = error === "no_existe";
  return (
    <PantallaDeEntrar>
      <VolverDeEntrar href="/bienvenida" />
      <PasosDeEntrar paso={1} />
      <TituloDeEntrar titulo="El código de tu club">
        Te lo da tu entrenador o tu club. Son letras y números.
      </TituloDeEntrar>

      <FormularioDelCodigo
        accion={irAlCodigo}
        codigo={noExiste ? (codigo ?? "").slice(0, 40) : undefined}
        errorDelCodigo={
          noExiste ? "Ese código no existe. Revísalo letra a letra o pídele otro a tu entrenador." : undefined
        }
      />

      <BotoneraDeEntrar centrada>
        <p className={styles.nota}>¿Ya tienes contraseña?</p>
        <EnlaceDeTexto href="/login" sentido="adelante">
          Iniciar sesión
        </EnlaceDeTexto>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
