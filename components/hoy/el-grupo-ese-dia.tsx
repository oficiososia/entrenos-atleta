import Link from "next/link";

import type { ElGrupoEseDia } from "@/lib/grupo-social/en-hoy-queries";
import { fraseDelGrupoEseDia, nombresEnFrase } from "@/lib/grupo-social/en-hoy";
import { cn } from "@/lib/utils";

import { AvataresApilados } from "./avatares-del-grupo";
import styles from "./hoy.module.css";

/**
 * «El grupo hoy» en el detalle de un día (Amanecer): los compañeros que
 * comparten y han entrenado ese día, con sus avatares apilados y una línea
 * («Ana G. y Luis M. también han entrenado hoy»). Lleva a `/grupo`.
 *
 * Solo lo HECHO: el plan de los demás no se comparte, así que un día futuro
 * (o sin nadie) no pinta nada, ni una invitación. Sin grupo o sin
 * consentimiento, tampoco (`leerElGrupoEseDia`). Si la lectura falla, se dice.
 */
export function ElGrupoEseDiaVista({ lectura, dia, hoy }: { lectura: ElGrupoEseDia; dia: string; hoy: string }) {
  if (lectura.estado === "nada") return null;
  if (lectura.estado === "fallo") {
    return (
      <p role="alert" className={cn("vidrio", styles.panelFallo)}>
        No se ha podido leer quién del grupo entrenó este día.
      </p>
    );
  }
  const { companeros } = lectura;
  if (companeros.length === 0) return null;
  const rotulo = dia === hoy ? "El grupo hoy" : "El grupo ese día";
  return (
    <Link
      href="/grupo"
      className={cn("pulsable pulsable-tarjeta vidrio", styles.tarjeta, styles.grupoDelDia)}
      aria-label={`${rotulo}: ${nombresEnFrase(companeros, companeros.length)} ${fraseDelGrupoEseDia(companeros, dia, hoy)}. Ver tu grupo`}
    >
      <span className="rotulo">{rotulo}</span>
      <span className={styles.grupoDelDiaFila}>
        <AvataresApilados personas={companeros} />
        <span className={styles.grupoTexto}>
          <b>{nombresEnFrase(companeros)}</b> {fraseDelGrupoEseDia(companeros, dia, hoy)}
        </span>
      </span>
    </Link>
  );
}
