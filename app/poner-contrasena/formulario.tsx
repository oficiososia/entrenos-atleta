"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BotonDeEntrar, CampoDeContrasena } from "@/components/entrar/campo-de-entrar";
import { useAccionDeEntrar, useBotonSobreElTeclado, useFormularioDeEntrar } from "@/components/entrar/formulario";
import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  SinRedDeEntrar,
  TituloDeEntrar,
  botonSecundarioDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { createClient } from "@/lib/supabase/client";

import { ponerContrasenaAction } from "./actions";

type Fase = "comprobando" | "lista" | "caducado";

// Lo que el navegador decía en su globo, en el idioma del móvil y a veces en
// inglés: lo decimos nosotros, igual en todos y junto al campo (24-oct,
// Alejandro puso 7 y no lo vio).
const MENSAJES = {
  password: {
    falta: "Escribe tu contraseña.",
    corto: "Tiene que tener al menos 8 caracteres.",
  },
};

/**
 * La sesión llega de dos formas (`lib/supabase/enlace-de-correo.ts`): ya en
 * las cookies (la abrió `/auth/confirm`) o en el `#fragmento` del enlace de la
 * plantilla por defecto de la invitación, que se recoge aquí y se borra de la
 * barra de direcciones.
 *
 * Con las pantallas de Entrar (23-dic-2026): un campo con su ojo, la ayuda y
 * el error debajo, y «Guardar y entrar». La acción y lo que recibe
 * (`password`) no han cambiado.
 */
export function PonerContrasena({ caducado }: { caducado: boolean }) {
  const [fase, setFase] = useState<Fase>(caducado ? "caducado" : "comprobando");
  // El correo de la sesión, solo para que el gestor de contraseñas sepa de quién es la nueva.
  const [correo, setCorreo] = useState<string | null>(null);
  // `ponerContrasenaAction`, la de siempre; el gancho solo añade qué hacer si la red se cae a mitad del envío.
  const {
    estado: state,
    accionDelFormulario: action,
    alEnviar,
    pendiente,
    corteDeRed,
    quitarCorte,
  } = useAccionDeEntrar(ponerContrasenaAction, {});
  const { form, errores, sinConexion, comprobar, alEscribir } = useFormularioDeEntrar(MENSAJES);
  const sinRed = sinConexion || corteDeRed;
  useBotonSobreElTeclado(form);
  // Al corregir la contraseña, el error del servidor sobre la anterior se va.
  const [corregido, setCorregido] = useState<typeof state | null>(null);
  const campo = useRef<HTMLInputElement>(null);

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
      if (!vivo) return;
      setCorreo(data.user?.email ?? null);
      setFase(data.user ? "lista" : "caducado");
    })();
    return () => {
      vivo = false;
    };
  }, [caducado]);

  // Lo que responde el servidor es sobre la contraseña: el foco vuelve a ella.
  useEffect(() => {
    if (state?.error) campo.current?.focus();
  }, [state]);

  if (fase === "comprobando") return <div aria-busy="true" />;

  if (fase === "caducado") {
    return (
      <>
        <MarcaDeEntrar />
        <TituloDeEntrar titulo="Este enlace ya no vale.">Pídele otro a tu entrenador.</TituloDeEntrar>
        <BotoneraDeEntrar>
          <Link href="/recuperar" transitionTypes={IR_AL_DETALLE} className={botonSecundarioDeEntrar}>
            Pedirlo por correo
          </Link>
        </BotoneraDeEntrar>
      </>
    );
  }

  const errorDelServidor = corregido === state ? undefined : state?.error;

  return (
    <>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Pon tu contraseña">La usarás con tu correo cada vez que entres.</TituloDeEntrar>

      <form
        ref={form}
        action={action}
        onSubmit={(e) => {
          if (comprobar(e)) alEnviar(e);
          else quitarCorte();
        }}
        onInput={(e) => {
          alEscribir(e);
          setCorregido(state);
        }}
        className={styles.form}
      >
        {/* Sin `name`: no se envía. Es para el gestor de contraseñas, que así
            guarda la nueva junto a este correo y no suelta. */}
        {correo ? (
          <input
            type="email"
            autoComplete="username"
            value={correo}
            readOnly
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
          />
        ) : null}
        <CampoDeContrasena
          ref={campo}
          id="poner-contrasena"
          etiqueta="Contraseña"
          name="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          enterKeyHint="go"
          ayuda="Mínimo 8 caracteres"
          error={errores.password ?? (sinRed ? undefined : errorDelServidor)}
        />
        <SinRedDeEntrar activo={sinRed} />
        <BotonDeEntrar enviando="Guardando…" pendiente={pendiente}>
          Guardar y entrar
        </BotonDeEntrar>
      </form>
    </>
  );
}
