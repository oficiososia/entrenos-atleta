"use client";

/**
 * Un consentimiento en Ajustes › Privacidad: su estado con fecha, lo que pasa
 * si lo retira (una línea), el texto entero plegado y el botón para darlo o
 * retirarlo. Retirar el de salud pide confirmación en la misma tarjeta (es el
 * que más cambia); el de la IA se retira de un toque, igual de fácil que se da
 * (art. 7.3). Los términos no se retiran aquí: se enlaza «Borrar mi cuenta».
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { cambiarConsentimientoAction } from "@/app/(app)/ajustes/privacidad/actions";
import { Button } from "@/components/ui/button";
import { NOMBRE_CONSENTIMIENTO, SI_LO_RETIRAS, type TipoDeConsentimiento } from "@/lib/consentimientos/textos";

const FECHA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });

export interface EstadoDeLaFila {
  otorgado: boolean | null;
  en: string | null;
  /** Lo aceptó con un texto anterior al vigente. */
  textoAnterior: boolean;
}

function lineaDeEstado(tipo: TipoDeConsentimiento, e: EstadoDeLaFila): string {
  const fecha = e.en ? FECHA.format(new Date(e.en)) : null;
  if (e.otorgado === null) return tipo === "ia_salud" ? "No lo has dado" : "Pendiente";
  if (!e.otorgado) return fecha ? `${tipo === "ia_salud" ? "No lo permites" : "Retirado"} desde el ${fecha}` : "Retirado";
  return fecha ? `Dado el ${fecha}${e.textoAnterior ? " (texto anterior)" : ""}` : "Dado";
}

export function FilaDeConsentimiento({
  tipo,
  estado,
  texto,
  necesitaSalud = false,
}: {
  tipo: TipoDeConsentimiento;
  estado: EstadoDeLaFila;
  texto: string;
  /** IA sin el de salud: no tiene efecto hasta que dé el de salud. */
  necesitaSalud?: boolean;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, empezar] = useTransition();
  const dado = estado.otorgado === true;

  function cambiar(otorgado: "si" | "no") {
    empezar(async () => {
      const r = await cambiarConsentimientoAction(tipo, otorgado);
      setConfirmando(false);
      if (r.ok) toast.success(otorgado === "si" ? "Permiso dado" : "Permiso retirado", { description: "Puedes cambiarlo cuando quieras." });
      else toast.error(r.error);
    });
  }

  return (
    <section className="vidrio flex flex-col gap-3 p-4" aria-labelledby={`consentimiento-${tipo}`}>
      <div className="flex flex-col gap-0.5">
        <h2 id={`consentimiento-${tipo}`} className="text-[length:var(--fs-5)] font-bold text-[color:var(--color-fg)]">
          {NOMBRE_CONSENTIMIENTO[tipo]}
        </h2>
        <p
          className={
            dado
              ? "text-[length:var(--fs-4)] font-semibold text-[color:var(--color-success-text)]"
              : "text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg-muted)]"
          }
        >
          {lineaDeEstado(tipo, estado)}
        </p>
        <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
          {necesitaSalud ? "Solo tiene efecto si das también el de datos de salud." : SI_LO_RETIRAS[tipo]}
        </p>
      </div>

      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[length:var(--fs-4)] font-semibold underline underline-offset-4 pulsable">
          Leer el texto
        </summary>
        <p className="mt-1 text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)] [overflow-wrap:anywhere]">{texto}</p>
      </details>

      {tipo === "terminos" ? (
        <div className="flex flex-wrap gap-x-4">
          <Link href="/terminos" className="inline-flex min-h-11 items-center text-[length:var(--fs-4)] font-semibold underline underline-offset-4 pulsable">
            Términos de uso
          </Link>
          <Link href="/privacidad" className="inline-flex min-h-11 items-center text-[length:var(--fs-4)] font-semibold underline underline-offset-4 pulsable">
            Política de privacidad
          </Link>
          {!dado ? (
            <Button variant="oro" size="sm" onClick={() => cambiar("si")} loading={guardando} disabled={guardando}>
              Aceptar
            </Button>
          ) : null}
        </div>
      ) : confirmando ? (
        <div className="flex flex-col gap-2" role="group" aria-label="Confirmar la retirada">
          <p className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">¿Retirar el permiso de salud?</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmando(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button variant="danger" size="sm" onClick={() => cambiar("no")} loading={guardando} disabled={guardando}>
              Sí, retirar
            </Button>
          </div>
        </div>
      ) : dado ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => (tipo === "salud" ? setConfirmando(true) : cambiar("no"))}
          loading={guardando}
          disabled={guardando}
        >
          Retirar
        </Button>
      ) : (
        <Button variant="oro" size="sm" className="self-start" onClick={() => cambiar("si")} loading={guardando} disabled={guardando}>
          {tipo === "ia_salud" ? "Permitir" : "Dar el permiso"}
        </Button>
      )}
    </section>
  );
}
