"use client";

/**
 * Un consentimiento en Ajustes › Privacidad: su estado con fecha, lo que pasa
 * si lo retira (una línea), el texto entero plegado y la acción para darlo o
 * retirarlo. Retirar el de salud pide confirmación en la misma tarjeta (es el
 * que más cambia); el de la IA se retira de un toque, igual de fácil que se da
 * (art. 7.3). Los términos no se retiran aquí: se enlaza «Borrar mi cuenta».
 *
 * Con la base de iPhone (23-dic-2026) es UN GRUPO de filas
 * (`components/cuenta/lista-de-ajustes.tsx`), con el nombre del permiso como
 * rótulo fuera:
 *  · el estado: «Dado el 2 de diciembre de 2026» y, a la derecha, «Sí» o «No»;
 *  · «Leer el texto», que se despliega ahí mismo (un `<details>`);
 *  · la acción: «Retirar» en el token de peligro, o «Dar el permiso» /
 *    «Permitir» / «Aceptar» en la tinta del acento. Al retirar el de salud,
 *    en su sitio salen la pregunta, «Sí, retirar» y «Cancelar».
 * El pie dice qué pasa si lo retira y, tras tocar, lo que ha pasado (guardado
 * o el error), además del aviso flotante de siempre. Los enlaces a los textos
 * legales, que iban en la tarjeta de los términos, están en el grupo «Textos»
 * de la página.
 */
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cambiarConsentimientoAction } from "@/app/(app)/ajustes/privacidad/actions";
import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import { CLASE_FILA, ContenidoDeFila, GrupoDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { NOMBRE_CONSENTIMIENTO, SI_LO_RETIRAS, type TipoDeConsentimiento } from "@/lib/consentimientos/textos";
import { cn } from "@/lib/utils";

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
  const [vuelve, setVuelve] = useState(false);
  const [guardando, empezar] = useTransition();
  const [resultado, setResultado] = useState<{ tono: "hecho" | "error"; texto: string } | null>(null);
  const dado = estado.otorgado === true;

  function cambiar(otorgado: "si" | "no") {
    setResultado(null);
    empezar(async () => {
      const r = await cambiarConsentimientoAction(tipo, otorgado);
      setConfirmando(false);
      if (r.ok) {
        toast.success(otorgado === "si" ? "Permiso dado" : "Permiso retirado", { description: "Puedes cambiarlo cuando quieras." });
        setResultado({ tono: "hecho", texto: otorgado === "si" ? "Guardado: permiso dado." : "Guardado: permiso retirado." });
      } else {
        toast.error(r.error);
        setResultado({ tono: "error", texto: r.error });
      }
    });
  }

  const giro = guardando ? <Loader2 className={cn(v.giro, "animate-spin")} aria-hidden /> : null;
  const CLASE_ACCION = cn(CLASE_FILA, v.accion, "cursor-pointer");
  const CLASE_PELIGRO = cn(CLASE_FILA, f.peligro, v.peligroQuieto, "cursor-pointer");

  return (
    <GrupoDeAjustes
      id={`consentimiento-${tipo}`}
      titulo={NOMBRE_CONSENTIMIENTO[tipo]}
      pie={
        <>
          {necesitaSalud ? "Solo tiene efecto si das también el de datos de salud." : SI_LO_RETIRAS[tipo]}
          {resultado ? (
            <span role={resultado.tono === "error" ? "alert" : "status"} className={v.estadoDelPie} data-tono={resultado.tono}>
              {resultado.texto}
            </span>
          ) : null}
        </>
      }
    >
      <div className={k.fila}>
        <ContenidoDeFila
          titulo={lineaDeEstado(tipo, estado)}
          chevron={false}
          derecha={<span className={cn(f.valor, dado && v.si)}>{dado ? "Sí" : "No"}</span>}
        />
      </div>

      <details className={v.desplegable}>
        <summary className={CLASE_FILA}>
          <ContenidoDeFila titulo="Leer el texto" />
        </summary>
        <p className={v.cuerpo} data-tono="apagado">
          {texto}
        </p>
      </details>

      {tipo === "terminos" ? (
        !dado ? (
          <button type="button" className={CLASE_ACCION} onClick={() => cambiar("si")} disabled={guardando} aria-busy={guardando || undefined}>
            <ContenidoDeFila titulo="Aceptar" chevron={false} derecha={giro} />
          </button>
        ) : null
      ) : confirmando ? (
        <div className={v.subfilas} role="group" aria-label="Confirmar la retirada">
          <p className={v.nota}>¿Retirar el permiso de salud?</p>
          <button type="button" className={CLASE_PELIGRO} onClick={() => cambiar("no")} disabled={guardando} aria-busy={guardando || undefined}>
            <ContenidoDeFila titulo="Sí, retirar" chevron={false} derecha={giro} />
          </button>
          <button
            type="button"
            className={CLASE_ACCION}
            // El botón «Retirar» que tenía el foco se va al abrir esto: el foco
            // pasa a «Cancelar», y al cancelar vuelve a «Retirar».
            autoFocus
            onClick={() => {
              setConfirmando(false);
              setVuelve(true);
            }}
            disabled={guardando}
          >
            <ContenidoDeFila titulo="Cancelar" chevron={false} />
          </button>
        </div>
      ) : dado ? (
        <button
          type="button"
          className={CLASE_PELIGRO}
          autoFocus={vuelve}
          onClick={() => (tipo === "salud" ? setConfirmando(true) : cambiar("no"))}
          disabled={guardando}
          aria-busy={guardando || undefined}
        >
          <ContenidoDeFila titulo="Retirar" chevron={false} derecha={giro} />
        </button>
      ) : (
        <button type="button" className={CLASE_ACCION} onClick={() => cambiar("si")} disabled={guardando} aria-busy={guardando || undefined}>
          <ContenidoDeFila titulo={tipo === "ia_salud" ? "Permitir" : "Dar el permiso"} chevron={false} derecha={giro} />
        </button>
      )}
    </GrupoDeAjustes>
  );
}
