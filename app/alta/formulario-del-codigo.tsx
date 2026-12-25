"use client";

import { useState } from "react";

import { BotonDeEntrar, CampoDeEntrar } from "@/components/entrar/campo-de-entrar";
import { useBotonSobreElTeclado, useEnvioConRed, useFormularioDeEntrar } from "@/components/entrar/formulario";
import { SinRedDeEntrar, estilosDeEntrar as styles } from "@/components/entrar/pantalla-de-entrar";

/**
 * El formulario del código, en el navegador: dice junto al campo si está
 * vacío, avisa si no hay conexión (al pulsar o a mitad del envío: el código
 * escrito se queda) y deja «Comprobar» a la vista con el teclado abierto.
 * Quién decide si el código vale sigue siendo el servidor: la acción
 * (`irAlCodigo`) y el campo que recibe (`codigo`) son los de siempre, y sin
 * JavaScript el formulario se envía igual.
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
  const { corteDeRed, pendiente, enviar, quitarCorte } = useEnvioConRed();
  useBotonSobreElTeclado(form);
  // El error del servidor habla del código que se envió: al tocarlo, se va.
  const [tocado, setTocado] = useState(false);

  return (
    <form
      ref={form}
      action={accion}
      onSubmit={(e) => {
        if (!comprobar(e)) return quitarCorte();
        // La misma acción y los mismos datos que enviaría el `<form>`.
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        // Lo que responda el servidor hablará de este envío.
        setTocado(false);
        enviar(async () => {
          await accion(datos);
        });
      }}
      onInput={(e) => {
        alEscribir(e);
        setTocado(true);
      }}
      className={styles.form}
    >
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
      <SinRedDeEntrar activo={sinConexion || corteDeRed} />
      <BotonDeEntrar enviando="Comprobando…" pendiente={pendiente}>
        Comprobar
      </BotonDeEntrar>
    </form>
  );
}
