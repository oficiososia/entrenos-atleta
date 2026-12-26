"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

import { alCambiarElSistema, ponerTema, temaDeLaCookie, type ColoresDeBarra } from "@/lib/tema/tema";

/**
 * Mantiene el tema puesto después de la carga (el primer pintado es del guion
 * del `<head>`, `lib/tema/tema.ts`). No pinta nada.
 *
 *  · Con «Sistema», sigue al sistema EN VIVO: si el iPhone pasa a oscuro al
 *    anochecer, la app también, sin recargar.
 *  · Al volver a la pestaña o a la app instalada, relee la cookie: la elección
 *    pudo cambiarse en otra pestaña.
 *  · En desarrollo, el Strict Mode de React remonta y deja `<html>` solo con
 *    los atributos del JSX (la guía de Next, «Re-applying attributes in
 *    development»): se vuelve a poner aquí, antes de pintar.
 *  · En cada navegación comprueba que su `<meta name="theme-color">` sigue la
 *    primera del `<head>`.
 */
export function TemaVivo({ barras }: { barras: ColoresDeBarra }) {
  const ruta = usePathname();

  useLayoutEffect(() => {
    const poner = () => ponerTema(temaDeLaCookie(document.cookie), barras);
    poner();
    const dejarDeEscuchar = alCambiarElSistema(poner);
    const alVolver = () => {
      if (document.visibilityState === "visible") poner();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      dejarDeEscuchar();
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [barras, ruta]);

  return null;
}
