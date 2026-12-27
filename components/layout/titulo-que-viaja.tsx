"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Compartido } from "./transiciones";

/**
 * EL TÍTULO QUE VIAJA CON SU TEXTO (27-dic-2026). En una lista (rutas,
 * segmentos, carreras, sesiones) se toca un nombre y ese nombre es el título de
 * la pantalla que se abre. El dato llega un poco después, así que el esqueleto
 * del destino es la otra punta del elemento compartido; y como el nombre ya se
 * sabe —es lo que se acaba de tocar—, el esqueleto lo pinta, en vez de una
 * barra gris en la que se convertiría el texto a medio vuelo.
 *
 * Se guarda en memoria, solo el último, y solo en el navegador (lo escribe un
 * `click`): al recargar o al llegar por un enlace de fuera no hay nada y el
 * esqueleto pinta su hueco, lo mismo que el servidor.
 */
let ultimo: { nombre: string; texto: string } | null = null;

export function recordarTitulo(nombre: string, texto: string) {
  ultimo = { nombre, texto };
}

export function tituloRecordado(nombre: string): string | null {
  return ultimo?.nombre === nombre ? ultimo.texto : null;
}

/** El `<Link>` de una fila cuyo título viaja. `viaja.nombre`, de `nombreCompartido`. */
export function EnlaceQueViaja({
  viaja,
  onClick,
  ...resto
}: ComponentProps<typeof Link> & { viaja: { nombre: string; texto: string } }) {
  return (
    <Link
      {...resto}
      onClick={(e) => {
        recordarTitulo(viaja.nombre, viaja.texto);
        onClick?.(e);
      }}
    />
  );
}

/** El título en el esqueleto del destino: el texto que se tocó o, si no se sabe, el `hueco`. */
export function TituloEnEspera({
  nombre,
  hueco,
  children,
}: {
  nombre: string;
  hueco: ReactNode;
  children: (texto: string) => ReactNode;
}) {
  const texto = tituloRecordado(nombre);
  return <Compartido nombre={nombre}>{texto ? children(texto) : hueco}</Compartido>;
}
