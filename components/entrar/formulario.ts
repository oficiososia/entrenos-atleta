"use client";

import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type RefObject,
} from "react";
import { requestFormReset } from "react-dom";
import { unstable_rethrow } from "next/navigation";

import { esCorteDeRed } from "@/lib/errores/corte-de-red";

/**
 * Lo que comparten los formularios de entrar en el NAVEGADOR. Nada de aquí
 * decide quién entra: las comprobaciones de verdad siguen en las acciones de
 * servidor, que no han cambiado. Esto solo dice ANTES, y junto al campo, lo
 * que el navegador ya decía en su globo («Rellena este campo»).
 *
 *  · `useFormularioDeEntrar`: lee la validez que el navegador ya calcula con
 *    los atributos de siempre (`required`, `type="email"`, `minLength`) y la
 *    pinta como error del campo, con palabras nuestras. Sin JavaScript el
 *    formulario conserva la validación nativa: `noValidate` se pone al
 *    hidratar, no en el HTML.
 *  · Sin conexión no se envía: se avisa en vez de dejar el botón girando.
 *  · `useEnvioConRed` y `useAccionDeEntrar`: si la red se cae A MITAD del
 *    envío, el formulario se queda como estaba (lo escrito, escrito), lo dice
 *    junto al botón y el botón vuelve a estar listo. Antes, ese corte acababa
 *    en la pantalla de error.
 *  · `useBotonSobreElTeclado`: con el teclado abierto, el botón principal se
 *    queda a la vista por encima.
 */

/** Los textos de un campo para cada cosa que puede faltarle. */
export type MensajesDeCampo = {
  /** Vacío y es obligatorio. */
  falta?: string;
  /** No tiene la forma que pide su `type` o su `pattern`. */
  formato?: string;
  /** Más corto que su `minLength`. */
  corto?: string;
  /** Más largo que su `maxLength`. */
  largo?: string;
};

function mensajeDe(campo: HTMLInputElement, m: MensajesDeCampo): string | null {
  const v = campo.validity;
  // `tooShort` solo salta con lo tecleado a mano: lo autorrellenado o pegado
  // por un gestor se mide aquí, con el mismo `minLength`.
  const corto = campo.minLength > 0 && campo.value.length > 0 && campo.value.length < campo.minLength;
  if (corto) return m.corto ?? campo.validationMessage;
  if (v.valid) return null;
  if (v.valueMissing) return m.falta ?? m.formato ?? campo.validationMessage;
  if (v.tooShort) return m.corto ?? campo.validationMessage;
  if (v.tooLong) return m.largo ?? campo.validationMessage;
  return m.formato ?? campo.validationMessage;
}

export function useFormularioDeEntrar(mensajes: Record<string, MensajesDeCampo>) {
  const form = useRef<HTMLFormElement>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [sinConexion, setSinConexion] = useState(false);
  const textos = useRef(mensajes);
  useEffect(() => {
    textos.current = mensajes;
  });

  // Con JavaScript, los errores los pinta el formulario; sin él, el navegador.
  useEffect(() => {
    if (form.current) form.current.noValidate = true;
  }, []);

  // Al volver la conexión, el aviso sobra.
  useEffect(() => {
    if (!sinConexion) return;
    const quitar = () => setSinConexion(false);
    window.addEventListener("online", quitar);
    return () => window.removeEventListener("online", quitar);
  }, [sinConexion]);

  /**
   * En el `onSubmit` del `<form>`. Devuelve `true` si se puede enviar; si no,
   * cancela el envío, pinta los errores y lleva el foco al primer campo mal.
   */
  const comprobar = useCallback((e: FormEvent<HTMLFormElement>): boolean => {
    const nuevos: Record<string, string> = {};
    let primero: HTMLInputElement | null = null;
    for (const el of Array.from(e.currentTarget.elements)) {
      if (!(el instanceof HTMLInputElement) || !el.name) continue;
      const m = textos.current[el.name];
      if (!m) continue;
      const texto = mensajeDe(el, m);
      if (texto) {
        nuevos[el.name] = texto;
        primero ??= el;
      }
    }
    setErrores(nuevos);
    if (primero) {
      e.preventDefault();
      primero.focus();
      return false;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      e.preventDefault();
      setSinConexion(true);
      return false;
    }
    setSinConexion(false);
    return true;
  }, []);

  /** En el `onInput` del `<form>`: al corregir un campo, su error se va. */
  const alEscribir = useCallback((e: FormEvent<HTMLFormElement>) => {
    const nombre = (e.target as HTMLInputElement | null)?.name;
    if (!nombre) return;
    setErrores((antes) => {
      if (!(nombre in antes)) return antes;
      const sin = { ...antes };
      delete sin[nombre];
      return sin;
    });
  }, []);

  return { form, errores, sinConexion, comprobar, alEscribir };
}

/**
 * UN ENVÍO QUE AGUANTA UN CORTE DE RED.
 *
 * `enviar(llamada)` lanza la acción de servidor dentro de una transición.
 * Si el `fetch` de la acción se rechaza porque no hay red, lo apunta
 * (`corteDeRed`) y no pasa nada más: el formulario sigue montado. Todo lo
 * demás se vuelve a lanzar tal cual:
 *  · la redirección de la acción (así llega «has entrado»): `unstable_rethrow`
 *    la devuelve a Next, que es quien navega;
 *  · cualquier otro fallo: a la pantalla de error de siempre.
 *
 * Mientras hay un envío en camino, otro no sale (ni con Intro ni con el botón).
 */
export function useEnvioConRed() {
  const [corteDeRed, setCorteDeRed] = useState(false);
  const [pendiente, empezar] = useTransition();
  const enCamino = useRef(false);

  const enviar = useCallback((llamada: () => Promise<void>) => {
    if (enCamino.current) return;
    enCamino.current = true;
    setCorteDeRed(false);
    empezar(async () => {
      try {
        await llamada();
      } catch (error) {
        unstable_rethrow(error);
        if (!esCorteDeRed(error, typeof navigator !== "undefined" && navigator.onLine === false)) throw error;
        setCorteDeRed(true);
      } finally {
        enCamino.current = false;
      }
    });
  }, []);

  const quitarCorte = useCallback(() => setCorteDeRed(false), []);

  return { corteDeRed, pendiente, enviar, quitarCorte };
}

/**
 * `useActionState`, pero con el corte de red a mitad del envío resuelto.
 *
 * El `<form action>` sigue siendo la acción de servidor TAL CUAL
 * (`accionDelFormulario`): sin JavaScript, o antes de hidratar, el
 * formulario se envía como siempre. Con JavaScript, `alEnviar` (en el
 * `onSubmit`, después de `comprobar`) llama a la MISMA acción con los mismos
 * dos argumentos (el estado anterior y los datos del formulario) y:
 *  · si responde, guarda su respuesta y vacía los campos sueltos, que es lo
 *    que React hace al terminar una acción de formulario (`requestFormReset`);
 *  · si la red se cae, no toca nada: lo escrito sigue ahí.
 */
export function useAccionDeEntrar<Estado>(
  accion: (previo: Awaited<Estado>, datos: FormData) => Estado | Promise<Estado>,
  inicial: Awaited<Estado>,
) {
  const [delFormulario, accionDelFormulario] = useActionState(accion, inicial);
  const [respuesta, setRespuesta] = useState<{ valor: Awaited<Estado> } | null>(null);
  const estado = respuesta ? respuesta.valor : delFormulario;
  const { corteDeRed, pendiente, enviar, quitarCorte } = useEnvioConRed();

  const ultimo = useRef(estado);
  useEffect(() => {
    ultimo.current = estado;
  });

  const alEnviar = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      // `comprobar` ya lo ha parado: falta un campo o no hay conexión.
      if (e.defaultPrevented) return;
      e.preventDefault();
      const formulario = e.currentTarget;
      const datos = new FormData(formulario);
      enviar(async () => {
        const valor = await accion(ultimo.current, datos);
        startTransition(() => {
          requestFormReset(formulario);
          setRespuesta({ valor });
        });
      });
    },
    [accion, enviar],
  );

  return { estado, accionDelFormulario, alEnviar, pendiente, corteDeRed, quitarCorte };
}

/**
 * Con el teclado abierto, el botón principal del formulario queda a la vista.
 *
 * Al enfocar un campo (y cada vez que el teclado cambia de alto) se desplaza
 * la página lo justo para que se vean a la vez el campo y el botón de enviar;
 * si los dos no caben, manda el campo. En iOS el teclado no encoge la página:
 * se le suma ese hueco por abajo (`--entrar-teclado`) para que haya adónde
 * desplazarse. Con `prefers-reduced-motion`, sin animación.
 */
export function useBotonSobreElTeclado(form: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const f = form.current;
    if (!f) return;
    const columna = f.closest<HTMLElement>("[data-columna-de-entrar]");
    const vista = window.visualViewport;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cuadro = 0;

    const acomodar = () => {
      const activo = document.activeElement;
      if (!(activo instanceof HTMLInputElement) || !f.contains(activo)) return;
      const boton = f.querySelector<HTMLElement>('button[type="submit"]');
      if (!boton) return;
      const arriba = vista?.offsetTop ?? 0;
      const alto = vista?.height ?? window.innerHeight;
      const tapado = Math.max(0, Math.round(window.innerHeight - alto - arriba));
      // Primero se mide y luego se escribe: al revés, cada medida obliga a maquetar otra vez.
      const bloque = (activo.closest("[data-campo-de-entrar]") ?? activo).getBoundingClientRect();
      const exceso = boton.getBoundingClientRect().bottom + 12 - (arriba + alto);
      columna?.style.setProperty("--entrar-teclado", `${tapado}px`);
      if (exceso <= 0) return;
      const holgura = bloque.top - 8 - arriba;
      const mover = Math.min(exceso, Math.max(0, holgura));
      if (mover > 0) window.scrollBy({ top: mover, behavior: quieto.matches ? "auto" : "smooth" });
    };

    const pedir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(acomodar);
    };
    // El teclado tarda en abrirse: una vez ya, y otra cuando la vista cambie.
    const alEnfocar = () => {
      pedir();
      window.setTimeout(pedir, 320);
    };
    const alSalir = () => {
      window.setTimeout(() => {
        if (!f.contains(document.activeElement)) columna?.style.setProperty("--entrar-teclado", "0px");
      }, 120);
    };

    f.addEventListener("focusin", alEnfocar);
    f.addEventListener("focusout", alSalir);
    vista?.addEventListener("resize", pedir);
    return () => {
      cancelAnimationFrame(cuadro);
      f.removeEventListener("focusin", alEnfocar);
      f.removeEventListener("focusout", alSalir);
      vista?.removeEventListener("resize", pedir);
      columna?.style.setProperty("--entrar-teclado", "0px");
    };
  }, [form]);
}
