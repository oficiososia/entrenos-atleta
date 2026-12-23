"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { useAbrirAjustesDelGrupo } from "@/components/grupo-social/ajustes-del-grupo";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { Icon } from "@/components/ui/icon";

import styles from "./pulso.module.css";

/**
 * La cabecera de la pestaña Grupo: la compartida (`components/layout/
 * cabecera-grande`, la misma que Hoy y Calendario) con «Grupo», el nombre del
 * grupo debajo y dos acciones de solo icono (el chat del grupo con sus no
 * leídos y «Qué compartes»). La barra plegada sale cuando la cabecera ENTERA
 * ha subido (`plegarCon="cabecera"`), no solo el título. Debajo, el
 * segmentado Grupo · Chat · Entrenador (`selector`).
 */
export function CabeceraDelGrupo({
  nombre,
  noLeidos = 0,
  selector,
  conBotones = true,
}: {
  nombre?: ReactNode;
  noLeidos?: number;
  selector?: ReactNode;
  /** Sin botones en la carga (aún no se sabe si tiene grupo). */
  conBotones?: boolean;
}) {
  return (
    <>
      <CabeceraGrande
        titulo="Grupo"
        subtitulo={nombre}
        plegarCon="cabecera"
        acciones={conBotones ? <Acciones noLeidos={noLeidos} /> : undefined}
      />
      {selector ? <div className={styles.selector}>{selector}</div> : null}
    </>
  );
}

function Acciones({ noLeidos }: { noLeidos: number }) {
  const abrirAjustes = useAbrirAjustesDelGrupo();
  return (
    <>
      <Link
        href="/grupo/chat"
        className={`pulsable ${styles.botonIcono}`}
        aria-label={noLeidos > 0 ? `Chat del grupo, ${noLeidos} sin leer` : "Chat del grupo"}
      >
        <Icon name="coach" size={22} />
        {noLeidos > 0 ? <span className={styles.noLeidos}>{noLeidos > 99 ? "99+" : noLeidos}</span> : null}
      </Link>
      <button type="button" className={`pulsable ${styles.botonIcono}`} onClick={abrirAjustes} aria-label="Qué compartes con tu grupo">
        <Icon name="ajustes" size={22} />
      </button>
    </>
  );
}
