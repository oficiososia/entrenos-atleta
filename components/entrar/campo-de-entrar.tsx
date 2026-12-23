"use client";

import {
  cloneElement,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import styles from "./entrar.module.css";

/**
 * El campo de las pantallas de entrar: la etiqueta encima (atada al campo con
 * `htmlFor`), la caja blanca de radio 10 y, debajo, la ayuda y el error.
 *
 *  · El error va JUNTO al campo que lo causa, con icono y texto (nunca solo
 *    color), en un `role="alert"` que se anuncia al aparecer; el campo lleva
 *    `aria-invalid` y `aria-describedby` apuntando a la ayuda y al error.
 *  · La letra es de 17 px: por debajo de 16, iOS amplía la pantalla al enfocar.
 *  · Mientras el formulario se envía (`useFormStatus`), el campo queda de solo
 *    lectura: no se puede cambiar lo que ya va de camino, y no pierde el foco.
 *
 * El `name`, el `autoComplete`, los topes y el `required` los pone quien lo
 * usa: son los de siempre de cada formulario.
 */
type PropsDeCampo = Omit<ComponentPropsWithRef<"input">, "id" | "className"> & {
  id: string;
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  /** El código del club: monoespaciada y con las letras separadas. */
  codigo?: boolean;
  /** Lo que va dentro de la caja, a la derecha (el ojo de la contraseña). */
  adorno?: ReactNode;
  /**
   * Marcado como error sin texto propio: lo explica un aviso del formulario,
   * al que apunta `aria-describedby`.
   */
  mal?: boolean;
};

export function CampoDeEntrar({
  id,
  etiqueta,
  ayuda,
  error,
  codigo = false,
  adorno,
  mal = false,
  readOnly,
  "aria-describedby": descritoPor,
  ...input
}: PropsDeCampo) {
  const { pending } = useFormStatus();
  const descripciones = [descritoPor, ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={styles.campo} data-campo-de-entrar>
      <label htmlFor={id} className={styles.etiqueta}>
        {etiqueta}
      </label>
      <div className={styles.caja} data-mal={error || mal ? "" : undefined}>
        <input
          id={id}
          className={cn(styles.entrada, codigo && styles.codigo)}
          aria-invalid={error || mal ? true : undefined}
          aria-describedby={descripciones || undefined}
          readOnly={readOnly || pending}
          {...input}
        />
        {adorno}
      </div>
      {ayuda ? (
        <p id={`${id}-ayuda`} className={styles.ayuda}>
          {ayuda}
        </p>
      ) : null}
      <ErrorDeEntrar id={`${id}-error`}>{error}</ErrorDeEntrar>
    </div>
  );
}

/**
 * La misma caja para un control que no es un `<input>` suelto: un área de
 * texto, una fecha, un desplegable. El hijo (uno) recibe el `id` que ata la
 * etiqueta, `aria-invalid` y `aria-describedby`. El `id` del bloque es el que
 * busca quien lleva la vista al primer campo con error.
 *
 * `sinCaja`: el control ya trae la suya (el `<Select>` de la app).
 */
export function CajaDeEntrar({
  id,
  etiqueta,
  ayuda,
  error,
  sinCaja = false,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  sinCaja?: boolean;
  children: ReactElement<Record<string, unknown>>;
}) {
  const control = `${id}-control`;
  const descripciones = [ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  const hijo = cloneElement(children, {
    id: control,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": descripciones || undefined,
  });
  return (
    <div className={styles.campo} id={id} data-campo-de-entrar>
      <label htmlFor={control} className={styles.etiqueta}>
        {etiqueta}
      </label>
      {sinCaja ? (
        hijo
      ) : (
        <div className={styles.caja} data-mal={error ? "" : undefined}>
          {hijo}
        </div>
      )}
      {ayuda ? (
        <p id={`${id}-ayuda`} className={styles.ayuda}>
          {ayuda}
        </p>
      ) : null}
      <ErrorDeEntrar id={`${id}-error`}>{error}</ErrorDeEntrar>
    </div>
  );
}

/** La clase de un `<input>` dentro de `<CajaDeEntrar>`. */
export const entradaDeEntrar = styles.entrada;

/** El área de texto de `<CajaDeEntrar>`. */
export function AreaDeTexto({ className, ...rest }: ComponentPropsWithRef<"textarea">) {
  return <textarea className={cn(styles.entrada, styles.area, className)} {...rest} />;
}

/** El error de un campo o de una casilla: icono y texto, anunciado al aparecer. */
export function ErrorDeEntrar({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className={styles.error}>
      <CircleAlert size={16} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/**
 * El campo de contraseña, con el ojo para verla.
 *
 *  · El ojo es un botón de 44 × 44 con nombre («Mostrar contraseña» /
 *    «Ocultar contraseña») y `aria-pressed`. No envía el formulario.
 *  · Al enviar vuelve a ocultarse: la contraseña no se queda a la vista en la
 *    pantalla de después, y el gestor de contraseñas ve un campo `password`.
 *  · Nunca pasa por el corrector ni por la mayúscula inicial, tampoco a la
 *    vista (`type="text"`): un corrector en la nube se la llevaría.
 */
export function CampoDeContrasena(props: Omit<PropsDeCampo, "type" | "adorno" | "codigo">) {
  const [visible, setVisible] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const form = boton.current?.form;
    if (!form) return;
    const ocultar = () => setVisible(false);
    form.addEventListener("submit", ocultar);
    return () => form.removeEventListener("submit", ocultar);
  }, []);

  return (
    <CampoDeEntrar
      {...props}
      type={visible ? "text" : "password"}
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
      adorno={
        <button
          ref={boton}
          type="button"
          className={cn("pulsable", styles.ojo)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={22} aria-hidden /> : <Eye size={22} aria-hidden />}
        </button>
      }
    />
  );
}

/**
 * El botón principal de un formulario de entrar: el de los tokens compartidos
 * (`<Button variant="oro" size="lg">`: relleno plano, 600, radio 10, sin
 * halo), a todo el ancho y con el alto del campo.
 *
 * Mientras se envía queda ocupado (`aria-busy`, el giro y el texto de
 * `enviando`: «Entrando…») y no se puede volver a pulsar. `pendiente` es para
 * los formularios que no usan una acción de `<form>` (el alta).
 */
export function BotonDeEntrar({
  children,
  enviando,
  pendiente = false,
  disabled,
  className,
  ...rest
}: Omit<ComponentPropsWithRef<"button">, "type"> & {
  enviando: string;
  pendiente?: boolean;
}) {
  const { pending } = useFormStatus();
  const ocupado = pending || pendiente;
  return (
    <Button
      type="submit"
      variant="oro"
      size="lg"
      loading={ocupado}
      disabled={disabled}
      className={cn(styles.principal, className)}
      {...rest}
    >
      {ocupado ? enviando : children}
    </Button>
  );
}

/**
 * El secundario que ENVÍA un formulario («Salir»): relleno gris, sin borde.
 * Ocupado mientras su formulario está en camino.
 */
export function BotonSecundarioDeEntrar({ children, className, ...rest }: ComponentPropsWithRef<"button">) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-busy={pending || undefined}
      disabled={pending}
      className={cn("pulsable", styles.secundario, className)}
      {...rest}
    >
      {children}
    </button>
  );
}
