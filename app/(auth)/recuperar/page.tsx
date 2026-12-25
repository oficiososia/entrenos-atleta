"use client";

import { LIMITE_EMAIL } from "@/lib/athlete/limites";
import { useEffect, useRef, useState } from "react";

import { recuperarAction } from "../actions";
import { BotonDeEntrar, CampoDeEntrar } from "@/components/entrar/campo-de-entrar";
import { useAccionDeEntrar, useBotonSobreElTeclado, useFormularioDeEntrar } from "@/components/entrar/formulario";
import {
  BotoneraDeEntrar,
  HechoDeEntrar,
  PantallaDeEntrar,
  SinRedDeEntrar,
  TituloDeEntrar,
  VolverDeEntrar,
  botonSecundarioDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { VOLVER } from "@/components/layout/transiciones";
import Link from "next/link";

const MENSAJES = {
  email: {
    falta: "Escribe tu correo.",
    formato: "Falta algo en el correo. Tiene que ser como nombre@correo.es.",
  },
};

/**
 * `/recuperar`: «He olvidado mi contraseña» (y pedir otro enlace si caducó).
 * La misma forma que `/login` (23-dic-2026): un campo, «Enviarme el enlace» y
 * «Volver».
 *
 * La acción es la de siempre (`recuperarAction`) y su respuesta también: la
 * pantalla de después dice lo mismo haya o no una cuenta con ese correo.
 */
export default function RecuperarPage() {
  // `recuperarAction`, la de siempre; el gancho solo añade qué hacer si la red se cae a mitad del envío.
  const {
    estado: state,
    accionDelFormulario: action,
    alEnviar,
    pendiente,
    corteDeRed,
    quitarCorte,
  } = useAccionDeEntrar(recuperarAction, {});
  const { form, errores, sinConexion, comprobar, alEscribir } = useFormularioDeEntrar(MENSAJES);
  const sinRed = sinConexion || corteDeRed;
  useBotonSobreElTeclado(form);

  // El correo, en estado: tras un error del servidor sigue escrito (React vacía
  // los campos sueltos al terminar la acción). Y al corregirlo, su error se va.
  const [correo, setCorreo] = useState("");
  const [corregido, setCorregido] = useState<typeof state | null>(null);

  const enviado = useRef<HTMLHeadingElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state?.enviado) enviado.current?.focus();
    // Lo que responde el servidor sale junto al correo: el foco va a él.
    else if (state?.error) campo.current?.focus();
  }, [state]);

  if (state?.enviado) {
    return (
      <PantallaDeEntrar>
        <HechoDeEntrar />
        <h1 ref={enviado} tabIndex={-1} className={styles.titulo}>
          Mira tu correo
        </h1>
        <p className={styles.sub}>
          Si hay una cuenta con ese correo, te hemos enviado un enlace para poner tu contraseña. Puede tardar un par de
          minutos; mira también en el correo no deseado.
        </p>
        <BotoneraDeEntrar>
          <Link href="/login" transitionTypes={VOLVER} className={botonSecundarioDeEntrar}>
            Volver a iniciar sesión
          </Link>
        </BotoneraDeEntrar>
      </PantallaDeEntrar>
    );
  }

  const hayErrorDeCampo = Object.keys(errores).length > 0;

  return (
    <PantallaDeEntrar>
      <VolverDeEntrar href="/login" />
      <TituloDeEntrar titulo="Recuperar contraseña">
        Escribe el correo con el que entras y te mandamos un enlace para poner una nueva.
      </TituloDeEntrar>

      <form
        ref={form}
        action={action}
        onSubmit={(e) => {
          if (comprobar(e)) alEnviar(e);
          else quitarCorte();
        }}
        onInput={alEscribir}
        className={styles.form}
      >
        <CampoDeEntrar
          id="recuperar-correo"
          etiqueta="Correo"
          name="email"
          ref={campo}
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder="nombre@correo.es"
          maxLength={LIMITE_EMAIL}
          value={correo}
          onChange={(e) => {
            setCorreo(e.target.value);
            setCorregido(state);
          }}
          // Lo que responde el servidor sobre el correo va junto al campo.
          error={errores.email ?? (hayErrorDeCampo || sinRed || corregido === state ? undefined : state?.error)}
        />
        <SinRedDeEntrar activo={sinRed} />
        <BotonDeEntrar enviando="Enviando…" pendiente={pendiente}>
          Enviarme el enlace
        </BotonDeEntrar>
      </form>
    </PantallaDeEntrar>
  );
}
