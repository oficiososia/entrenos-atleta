"use client";

import { useState } from "react";

import { BotonDeEntrar, CampoDeEntrar } from "@/components/entrar/campo-de-entrar";
import { useBotonSobreElTeclado, useFormularioDeEntrar } from "@/components/entrar/formulario";
import { AvisoDeEntrar, estilosDeEntrar as styles } from "@/components/entrar/pantalla-de-entrar";

/**
 * El formulario del código, en el navegador: dice junto al campo si está
 * vacío, avisa si no hay conexión y deja «Comprobar» a la vista con el
 * teclado abierto. Quién decide si el código vale sigue siendo el servidor:
 * la acción (`irAlCodigo`) y el campo que recibe (`codigo`) son los de
 * siempre, y sin JavaScript el formulario se envía igual.
 */

const MENSAJES = { codigo: { falta: "Escribe el código que te han dado." } };

export function FormularioDelCodigo({
  accion,
  codigo,
  errorDelCodigo,
}: {
  accion: (formData: FormData) => void | Promise<void>;
  /** Lo que se tecleó la última vez, cuando el código no existía. */
  codigo?: string;
  /** Lo que respondió el servidor a ese código. */
  errorDelCodigo?: string;
}) {
  const { form, errores, sinConexion, comprobar, alEscribir } = useFormularioDeEntrar(MENSAJES);
  useBotonSobreElTeclado(form);
  // El error del servidor habla del código que se envió: al tocarlo, se va.
  const [tocado, setTocado] = useState(false);

  return (
    <form
      ref={form}
      action={accion}
      onSubmit={comprobar}
      onInput={(e) => {
        alEscribir(e);
        setTocado(true);
      }}
      className={styles.form}
    >
      {sinConexion ? (
        <AvisoDeEntrar tono="sin-conexion">No hay conexión. Cuando vuelva, pulsa «Comprobar» otra vez.</AvisoDeEntrar>
      ) : null}
      <CampoDeEntrar
        id="alta-codigo"
        etiqueta="Código"
        codigo
        name="codigo"
        required
        defaultValue={codigo}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="go"
        maxLength={40}
        ayuda="Mayúsculas, espacios y guiones dan igual."
        error={errores.codigo ?? (tocado ? undefined : errorDelCodigo)}
      />
      <BotonDeEntrar enviando="Comprobando…">Comprobar</BotonDeEntrar>
    </form>
  );
}
