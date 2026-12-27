"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import styles from "./fuerza-guiada.module.css";

/**
 * LA FUERZA GUIADA MIENTRAS CARGA: las mismas cajas (las clases de la propia
 * pantalla) con hueso dentro. Son dos pantallas y se sabe cuál viene por la
 * dirección: con `?empezar=1`, el primer ejercicio (el vídeo, el nombre, las
 * dos cifras con su «−» y su «+» y los botones de abajo); sin él, la lista de
 * ejercicios. Al usar `.pantalla`, la barra de pestañas ya no está desde el
 * principio, como en la pantalla de verdad.
 */
export function EsqueletoDeFuerza() {
  return (
    <div className={styles.pantalla} aria-busy="true">
      <span className="sr-only" role="status">
        Cargando la sesión de fuerza…
      </span>
      <Suspense fallback={<Ejercicio />}>
        <SegunLaDireccion />
      </Suspense>
    </div>
  );
}

function SegunLaDireccion() {
  return useSearchParams().get("empezar") === "1" ? <Ejercicio /> : <Lista />;
}

function Cifra() {
  return (
    <div className={styles.paso}>
      <Skeleton className="my-1 h-3 w-28" />
      <div className={styles.pasoFila}>
        <Skeleton className="h-10 w-20" />
        <Skeleton className="size-14 rounded-[var(--radio-boton)]" />
        <Skeleton className="size-14 rounded-[var(--radio-boton)]" />
      </div>
    </div>
  );
}

function Ejercicio() {
  return (
    <>
      <div className={styles.barra} aria-hidden>
        <span className="grid size-14 place-items-center">
          <Skeleton className="size-5" />
        </span>
        <Skeleton className="h-1 flex-1" />
        <Skeleton className="ml-3 h-3 w-10" />
      </div>
      <Skeleton className="aspect-[16/10] w-full rounded-[var(--radius-tarjeta)]" />
      <div className={styles.cabecera} aria-hidden>
        <Skeleton className="my-[3px] h-7 w-3/5" />
        <Skeleton className="my-1 h-3.5 w-36" />
        <Skeleton className="my-1 h-3 w-52" />
      </div>
      <div className={styles.cifras} aria-hidden>
        <Cifra />
        <Cifra />
      </div>
      <div className={styles.pie} aria-hidden>
        <Skeleton className="h-16 w-full rounded-[var(--radio-boton)]" />
        <div className={styles.secundarias}>
          <Skeleton className="h-14 rounded-[var(--radio-boton)]" />
          <Skeleton className="h-14 rounded-[var(--radio-boton)]" />
        </div>
      </div>
    </>
  );
}

function Lista() {
  return (
    <>
      <div className={styles.barra} aria-hidden>
        <Skeleton className="ml-3 h-4 w-20" />
      </div>
      <div className={styles.cabecera} aria-hidden>
        <Skeleton className="my-[3px] h-7 w-4/5" />
        <Skeleton className="my-1 h-3 w-40" />
      </div>
      <div className={styles.lista} aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${styles.fila} ${styles.filaConMedia}`}>
            <Skeleton className={styles.filaMedia} />
            <span className={styles.filaNombre}>
              <Skeleton className="my-1 h-3.5 w-28" />
            </span>
            <span className={styles.filaDosis}>
              <Skeleton className="my-1 h-3 w-16" />
            </span>
          </div>
        ))}
      </div>
      <div className={styles.pie} aria-hidden>
        <Skeleton className="h-16 w-full rounded-[var(--radio-boton)]" />
      </div>
    </>
  );
}
