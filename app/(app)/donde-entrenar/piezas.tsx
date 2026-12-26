import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CircleAlert, Loader2 } from "lucide-react";

import k from "@/components/cuenta/ajustes.module.css";
import { CLASE_FILA, GrupoDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import type { ComponenteIcono } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import e from "./donde-entrenar.module.css";

/**
 * Las piezas que comparten los tres buscadores de «Dónde entrenar» (rutas,
 * tramos e instalaciones), con la base de iPhone (23-dic-2026): todo son
 * filas dentro de la tarjeta lisa del kit de Ajustes
 * (`components/cuenta/lista-de-ajustes.tsx`).
 *
 *  · `<FilaDeAccion>`: la fila que HACE algo («Buscar rutas desde aquí»,
 *    «Reintentar», «Ver las 12 restantes»), en la tinta del acento.
 *  · `<TarjetaDeAviso>`: lo que no es un resultado, dicho en una tarjeta: no
 *    hay nada (qué ha pasado y qué probar) o se está calculando.
 *  · `<TarjetaDeFallo>`: no se ha podido mirar, con su «Reintentar» si sirve.
 *
 * Los estilos propios, en `donde-entrenar.module.css`.
 */

/** La fila sin pulsado (un dato, un aviso): la del kit, sin el velo. */
export const FILA_QUIETA = k.fila;

export function FilaDeAccion({
  icono: Icono,
  ocupado = false,
  disabled,
  className,
  children,
  ...resto
}: {
  icono?: ComponenteIcono;
  /** Está en ello: gira, se apaga y no se puede volver a pulsar. */
  ocupado?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">) {
  return (
    <button
      type="button"
      disabled={disabled || ocupado}
      aria-busy={ocupado || undefined}
      className={cn(CLASE_FILA, e.accion, className)}
      {...resto}
    >
      {ocupado ? (
        <Loader2 className={cn(e.accionIcono, e.giro, "animate-spin")} aria-hidden />
      ) : Icono ? (
        <Icono className={e.accionIcono} aria-hidden />
      ) : null}
      <span className={f.texto}>
        <span className={f.titulo}>{children}</span>
      </span>
    </button>
  );
}

export function TarjetaDeAviso({
  id,
  titulo,
  descripcion,
  esperando = false,
}: {
  id: string;
  titulo: string;
  descripcion: ReactNode;
  /** Con el giro a la izquierda: no es «no hay», es «todavía no». */
  esperando?: boolean;
}) {
  return (
    <GrupoDeAjustes id={id}>
      <div className={FILA_QUIETA}>
        {esperando ? <Loader2 className={cn(e.iconoDeEspera, e.giro, "animate-spin")} aria-hidden /> : null}
        <div className={f.texto}>
          <p className={f.titulo}>{titulo}</p>
          <p className={f.detalle}>{descripcion}</p>
        </div>
      </div>
    </GrupoDeAjustes>
  );
}

export function TarjetaDeFallo({
  id,
  motivo,
  alReintentar,
}: {
  id: string;
  motivo: string;
  /** Sin él no hay «Reintentar»: volver a pulsar no arreglaría nada (un permiso denegado). */
  alReintentar?: () => void;
}) {
  return (
    <GrupoDeAjustes id={id}>
      <div className={FILA_QUIETA} data-tono="error">
        <CircleAlert className={e.iconoDeFallo} aria-hidden />
        <div className={f.texto}>
          <p className={e.frase}>{motivo}</p>
        </div>
      </div>
      {alReintentar ? <FilaDeAccion onClick={alReintentar}>Reintentar</FilaDeAccion> : null}
    </GrupoDeAjustes>
  );
}

/** Una frase suelta en su tarjeta (por qué no hay puertos). */
export function TarjetaDeFrase({ children }: { children: ReactNode }) {
  return (
    <div className={k.lista}>
      <div className={FILA_QUIETA}>
        <div className={f.texto}>
          <p className={e.frase}>{children}</p>
        </div>
      </div>
    </div>
  );
}
