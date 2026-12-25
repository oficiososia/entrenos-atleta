import Link from "next/link";
import type { ReactNode } from "react";
import { CircleAlert, WifiOff } from "lucide-react";

import { SimboloDeMarca } from "@/components/brand/logo-de-marca";
import { EnlacesLegales } from "@/components/legal/enlaces-legales";
import { Compartido, IR_AL_DETALLE, Pantalla, VOLVER } from "@/components/layout/transiciones";
import { CheckDibujado } from "@/components/ui/check-dibujado";
import { Icon } from "@/components/ui/icon";
import { SIN_CONEXION } from "@/lib/errores/corte-de-red";
import { cn } from "@/lib/utils";
import { marca } from "@/marcas";

import styles from "./entrar.module.css";

/**
 * LAS PANTALLAS DE ENTRAR (23-dic-2026): bienvenida, iniciar sesión,
 * recuperar, el código del club, el alta, el acceso por enlace, poner la
 * contraseña y los permisos al entrar. Del boceto aprobado
 * (`entrenos-archivo/2026-12-23-mockup-ajustes-chat-entrar`).
 *
 * Es SOLO el aspecto. Quién entra, con qué, a dónde va después y qué se
 * guarda lo deciden las acciones de servidor de cada ruta, que no han
 * cambiado.
 *
 * Qué pone cada pieza:
 *  · `<PantallaDeEntrar>`: la región principal, la columna (440; `ancha`, 560)
 *    y, al pie, los tres textos legales de siempre (`<EnlacesLegales>`).
 *    Va dentro de `<Pantalla>`: al ir de una a otra, la nueva entra desde la
 *    derecha; al volver, al revés; y al entrar en la app, un fundido cruzado.
 *    Con `prefers-reduced-motion` todo queda en un fundido (`--mov-*` a 0).
 *  · `<MarcaDeEntrar>`: el icono de la app. Es el MISMO objeto en la
 *    bienvenida (64) y en iniciar sesión (40): viaja de una a otra.
 *  · `<TituloDeEntrar>`: el `<h1>` y su frase.
 *  · `<PasosDeEntrar>`: la barra de pasos del alta.
 *  · `<AvisoDeEntrar>`: lo que afecta al formulario entero (las credenciales
 *    no coinciden). `role="alert"`: se anuncia al aparecer.
 *  · `<SinRedDeEntrar>`: «No hay conexión», junto al botón.
 *
 * También la llevan el 404, los dos errores y `/cuenta-borrada`: la marca,
 * un título, una frase y una acción. `dentro` es el error de una pantalla de
 * la app (`app/(app)/error.tsx`): ahí la región principal y la barra ya las
 * pone la app, así que no hay `<main>` propio, ni alto de ventana, ni pie.
 *
 * «Preparar carrera» sigue con `components/entrada/marco-de-entrada.tsx`.
 */
export function PantallaDeEntrar({
  children,
  cielo = false,
  ancha = false,
  dentro = false,
}: {
  children: ReactNode;
  /** La bienvenida: el cielo de la marca en la mitad de arriba. */
  cielo?: boolean;
  /** El cuestionario del alta: columna de 560. */
  ancha?: boolean;
  /** Dentro de la app (el error de una pantalla): sin `<main>`, sin pie. */
  dentro?: boolean;
}) {
  if (dentro) {
    return (
      <div className={cn(styles.pantalla, styles.dentro)}>
        <div className={styles.columna} data-columna-de-entrar>
          <div className={styles.cuerpo}>{children}</div>
        </div>
      </div>
    );
  }
  return (
    <Pantalla>
      <main className={cn(styles.pantalla, cielo && styles.cielo)}>
        <div className={cn(styles.columna, ancha && styles.ancha)} data-columna-de-entrar>
          <div className={styles.cuerpo}>{children}</div>
          <div className={styles.pie}>
            {marca.id === "nexo" ? null : <p className={styles.nota} translate="no">by Nexo</p>}
            <EnlacesLegales tono="texto" />
          </div>
        </div>
      </main>
    </Pantalla>
  );
}

/** «‹ Volver»: un enlace de verdad, con la transición de volver. */
export function VolverDeEntrar({ href, children = "Volver" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} transitionTypes={VOLVER} className={cn("pulsable", styles.volver)}>
      <Icon name="atras" size={22} strokeWidth={2.2} />
      {children}
    </Link>
  );
}

/**
 * El icono de la app. `etiqueta` vacía (decorativo) cuando el nombre ya está
 * escrito al lado (la bienvenida).
 */
export function MarcaDeEntrar({ grande = false, etiqueta = marca.nombre }: { grande?: boolean; etiqueta?: string }) {
  return (
    <Compartido nombre="entrar-marca">
      <span className={cn(styles.marca, grande && styles.marcaGrande)}>
        <SimboloDeMarca size={grande ? 42 : 26} tone="light" etiqueta={etiqueta} />
      </span>
    </Compartido>
  );
}

/** El título de la pantalla (`<h1>`) y, debajo, su frase. */
export function TituloDeEntrar({
  titulo,
  grande = false,
  children,
}: {
  titulo: ReactNode;
  grande?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <h1 className={cn(styles.titulo, grande && styles.tituloGrande)}>{titulo}</h1>
      {children ? <p className={cn(styles.sub, grande && styles.subGrande)}>{children}</p> : null}
    </>
  );
}

/** La barra de pasos del alta: «1 de 3». La barra es decorativa; el texto lo dice. */
export function PasosDeEntrar({ paso, de = 3 }: { paso: number; de?: number }) {
  return (
    <>
      <div className={styles.pasos} aria-hidden>
        {Array.from({ length: de }, (_, i) => (
          <i key={i} data-hecho={i < paso ? "" : undefined} />
        ))}
      </div>
      <p className={styles.pasoTexto}>
        <span className="sr-only">Paso </span>
        {paso} de {de}
      </p>
    </>
  );
}

/**
 * Un aviso del formulario entero. Se puede enfocar (`tabIndex={-1}`): tras un
 * intento fallido el foco va aquí, para que quien usa teclado o lector no se
 * quede en el botón apagado.
 */
export function AvisoDeEntrar({
  children,
  tono = "error",
  id,
  ref,
}: {
  children: ReactNode;
  tono?: "error" | "dato";
  /** Para que un campo lo señale con `aria-describedby`. */
  id?: string;
  ref?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      id={id}
      role={tono === "dato" ? "status" : "alert"}
      tabIndex={-1}
      data-tono={tono === "dato" ? "dato" : undefined}
      className={styles.aviso}
    >
      <CircleAlert size={18} aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/**
 * «No hay conexión. Vuelve a intentarlo.», junto al botón de enviar: sale
 * tanto si no hay red al pulsar como si se cae a mitad del envío. Lo escrito
 * sigue en el formulario y el botón, listo.
 *
 * El párrafo está siempre (vacío no ocupa): así un lector de pantalla lo
 * anuncia al llenarse, sin cortar lo que esté diciendo (`role="status"`).
 */
export function SinRedDeEntrar({ activo }: { activo: boolean }) {
  return (
    <p role="status" className={styles.sinRed}>
      {activo ? (
        <>
          <WifiOff size={16} aria-hidden />
          <span>{SIN_CONEXION}</span>
        </>
      ) : null}
    </p>
  );
}

/** El grupo de botones del fondo de la pantalla. */
export function BotoneraDeEntrar({ children, centrada = false }: { children: ReactNode; centrada?: boolean }) {
  return <div className={cn(styles.botonera, centrada && styles.botoneraCentrada)}>{children}</div>;
}

/** Una acción secundaria: un enlace de texto, con 44 de alto para el dedo. */
export function EnlaceDeTexto({
  href,
  sentido,
  lado,
  documento = false,
  children,
}: {
  href: string;
  /** La transición: `adelante` entra desde la derecha, `atras` vuelve. Sin él, fundido. */
  sentido?: "adelante" | "atras";
  lado?: "derecha" | "izquierda";
  /**
   * Un `<a>` y no `<Link>`: pide un documento nuevo. Para el error global,
   * donde una navegación de cliente volvería al mismo árbol roto.
   */
  documento?: boolean;
  children: ReactNode;
}) {
  if (documento) {
    return (
      <a href={href} className={cn("pulsable", styles.enlace)}>
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      transitionTypes={sentido === "adelante" ? IR_AL_DETALLE : sentido === "atras" ? VOLVER : undefined}
      className={cn(
        "pulsable",
        styles.enlace,
        lado === "derecha" && styles.enlaceDerecha,
        lado === "izquierda" && styles.enlaceIzquierda,
      )}
    >
      {children}
    </Link>
  );
}

/** Las clases del botón secundario (relleno gris de iOS), para un enlace o un botón. */
export const botonSecundarioDeEntrar = cn("pulsable", styles.secundario);

/** Las clases del alto del principal (50, el del campo). Se suman a `<Button variant="oro" size="lg">`. */
export const botonPrincipalDeEntrar = styles.principal;

/** El círculo verde con el check que se dibuja: «enviado», «listo». Decorativo. */
export function HechoDeEntrar() {
  return (
    <span className={styles.hecho} aria-hidden>
      <CheckDibujado size={32} />
    </span>
  );
}


export { styles as estilosDeEntrar };
