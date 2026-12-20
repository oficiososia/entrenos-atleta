import type { ReactNode } from "react";

import { LogoDeMarca } from "@/components/brand/logo-de-marca";
import { EnlacesLegales } from "@/components/legal/enlaces-legales";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { cn } from "@/lib/utils";

import styles from "./marco-de-entrada.module.css";

/**
 * El marco de las pantallas de ENTRADA (Amanecer, 2-nov-2026): lo que se ve
 * antes de estar dentro de la app o cuando la app no puede enseñar lo suyo.
 * Lo usan el acceso (`app/(auth)/layout.tsx`: `/login`, `/recuperar`), el alta
 * sin cuenta (`/alta`, `/alta/<código>`), `/poner-contrasena` y su `/listo`,
 * `/sin-vincular`, `/cuenta-borrada`, el 404 (`app/not-found.tsx`) y los dos
 * errores (`app/(app)/error.tsx`, `app/global-error.tsx`). Sustituye a
 * `app/alta/marco.tsx` y a los cuatro encuadres a mano que había.
 *
 * Fuera de la app, el cielo (`<Cielo>`, el único) ocupa la pantalla entera y
 * la columna va centrada: el logo N arriba, el titular en display sobre el
 * cielo y el contenido en tarjetas de vidrio (`.vidrio`). Dentro de la app
 * (`enLaApp`, el error de `(app)`) no hay logo —ya está la barra— y el cielo
 * es el de siempre. Las piezas entran escalonadas (`<EntradaEscalonada>`).
 * Fuera de la app, al pie, los enlaces a Privacidad, Términos y Aviso legal
 * (`<EnlacesLegales>`, auditoría 10-nov-2026 R-08).
 */
export function MarcoDeEntrada({
  children,
  ancho = "estrecho",
  enLaApp = false,
}: {
  children: ReactNode;
  /**
   * «estrecho» (420): un formulario o un aviso; «ancho» (560): el cuestionario del alta;
   * «doble» (1120): dos columnas en escritorio (la página pública y el enlace personal de
   * «Preparar carrera»); en el móvil es una columna como «ancho».
   */
  ancho?: "estrecho" | "ancho" | "doble";
  enLaApp?: boolean;
}) {
  // Fuera de la app, el marco ES la región principal; dentro ya la pone el shell.
  const Raiz = enLaApp ? "div" : "main";
  return (
    <Raiz className={cn(styles.marco, !enLaApp && styles.pantalla)}>
      <Cielo alto={enLaApp ? "medio" : "pantalla"}>
        <EntradaEscalonada className={cn(styles.columna, styles[ancho])}>
          {enLaApp ? null : <LogoDeMarca size={32} tone="cielo" className={styles.logo} />}
          {children}
          {/* Privacidad · Términos · Aviso legal, al pie de toda pantalla de
              entrada (auditoría 10-nov, R-08). Dentro de la app, no: allí
              están en Ajustes. */}
          {enLaApp ? null : <EnlacesLegales className={styles.pie} />}
        </EntradaEscalonada>
      </Cielo>
    </Raiz>
  );
}

/** El titular sobre el cielo, en display; `children` va debajo en texto corriente. */
export function TituloDeEntrada({ titulo, children }: { titulo: ReactNode; children?: ReactNode }) {
  return (
    <header className={styles.cabecera}>
      <h1 className={styles.titulo}>{titulo}</h1>
      {children ? <p className={styles.entradilla}>{children}</p> : null}
    </header>
  );
}

/** La tarjeta de vidrio de una pantalla de entrada (el material es `.vidrio`, global). */
export function TarjetaDeEntrada({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("vidrio", styles.tarjeta, className)}>{children}</div>;
}
