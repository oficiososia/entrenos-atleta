"use client";

import { LIMITE_CONTRASENA, LIMITE_EMAIL } from "@/lib/athlete/limites";
import { NO_COINCIDEN } from "@/lib/supabase/mensaje-de-login";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { loginAction } from "../actions";
import { BotonDeEntrar, CampoDeContrasena, CampoDeEntrar } from "@/components/entrar/campo-de-entrar";
import { useAccionDeEntrar, useBotonSobreElTeclado, useFormularioDeEntrar } from "@/components/entrar/formulario";
import {
  AvisoDeEntrar,
  BotoneraDeEntrar,
  EnlaceDeTexto,
  MarcaDeEntrar,
  PantallaDeEntrar,
  SinRedDeEntrar,
  TituloDeEntrar,
  VolverDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";

const initial: { error?: string; email?: string } = {};

/** Lo que el navegador ya comprueba con `required` y `type="email"`, dicho junto al campo. */
const MENSAJES = {
  email: {
    falta: "Escribe tu correo.",
    formato: "Falta algo en el correo. Tiene que ser como nombre@correo.es.",
  },
  password: { falta: "Escribe tu contraseña." },
};

/**
 * `/login` (23-dic-2026, el boceto de Entrar): el icono de la app, «Inicia
 * sesión», los dos campos, «He olvidado mi contraseña» y «Entrar».
 *
 * La acción es la de siempre (`loginAction`) y recibe lo mismo: `email` y
 * `password`. Lo nuevo es cómo se ve y cómo se dice:
 *  · Cada campo dice lo suyo debajo («Escribe tu correo.»). Lo que responde
 *    el servidor (las credenciales no coinciden, demasiados intentos) va
 *    arriba, para el formulario entero: no dice cuál de los dos falla.
 *  · Tras un intento fallido el correo sigue escrito, el foco va al aviso y
 *    la contraseña, que hay que volver a escribir, queda marcada hasta que se
 *    toca. Se marca igual exista o no la cuenta.
 *  · Enviando: «Entrando…», el botón ocupado y los campos de solo lectura.
 *  · Sin conexión no se envía: se avisa.
 *  · Al entrar, la app llega con un fundido cruzado.
 */
export default function LoginPage() {
  // `loginAction`, la de siempre; el gancho solo añade qué hacer si la red se cae a mitad del envío.
  const {
    estado: state,
    accionDelFormulario: action,
    alEnviar,
    pendiente,
    corteDeRed,
    quitarCorte,
  } = useAccionDeEntrar(loginAction, initial);
  const { form, errores, sinConexion, comprobar, alEscribir } = useFormularioDeEntrar(MENSAJES);
  const sinRed = sinConexion || corteDeRed;
  useBotonSobreElTeclado(form);

  const aviso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state?.error) aviso.current?.focus();
  }, [state]);

  const hayErrorDeCampo = Object.keys(errores).length > 0;
  const avisoDelServidor = !sinRed && !hayErrorDeCampo ? state?.error : undefined;
  // La contraseña marcada tras un «no coinciden», hasta que se vuelve a escribir.
  const [reescrita, setReescrita] = useState<typeof state | null>(null);
  const contrasenaMarcada = avisoDelServidor === NO_COINCIDEN && reescrita !== state;

  /** «Siguiente» en el teclado del correo pasa a la contraseña en vez de enviar. */
  function alPulsarEnElCorreo(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    const clave = form.current?.elements.namedItem("password");
    if (clave instanceof HTMLInputElement && !clave.value) {
      e.preventDefault();
      clave.focus();
    }
  }

  return (
    <PantallaDeEntrar>
      <VolverDeEntrar href="/bienvenida" />
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Inicia sesión">Con el correo que diste a tu club.</TituloDeEntrar>

      {avisoDelServidor ? (
        <AvisoDeEntrar ref={aviso} id="entrar-aviso">
          {avisoDelServidor}
        </AvisoDeEntrar>
      ) : null}

      <form
        ref={form}
        action={action}
        onSubmit={(e) => {
          if (comprobar(e)) alEnviar(e);
          else quitarCorte();
        }}
        onInput={(e) => {
          alEscribir(e);
          if ((e.target as HTMLInputElement).name === "password") setReescrita(state);
        }}
        className={styles.form}
      >
        <CampoDeEntrar
          id="entrar-correo"
          etiqueta="Correo"
          name="email"
          type="email"
          required
          // `username`: así el gestor de contraseñas lo empareja con la de debajo.
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="nombre@correo.es"
          maxLength={LIMITE_EMAIL}
          // Tras un intento fallido, el correo sigue escrito: solo hay que repetir la contraseña.
          defaultValue={state?.email}
          key={state?.email ?? "vacio"}
          error={errores.email}
          onKeyDown={alPulsarEnElCorreo}
        />

        <CampoDeContrasena
          id="entrar-contrasena"
          etiqueta="Contraseña"
          name="password"
          required
          autoComplete="current-password"
          enterKeyHint="go"
          maxLength={LIMITE_CONTRASENA}
          error={errores.password}
          mal={contrasenaMarcada}
          aria-describedby={contrasenaMarcada ? "entrar-aviso" : undefined}
        />

        <EnlaceDeTexto href="/recuperar" sentido="adelante" lado="derecha">
          He olvidado mi contraseña
        </EnlaceDeTexto>

        <SinRedDeEntrar activo={sinRed} />
        <BotonDeEntrar enviando="Entrando…" pendiente={pendiente}>
          Entrar
        </BotonDeEntrar>
      </form>

      <BotoneraDeEntrar centrada>
        <p className={styles.nota}>¿Es tu primera vez?</p>
        <EnlaceDeTexto href="/alta" sentido="adelante">
          Tengo un código de mi club
        </EnlaceDeTexto>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
