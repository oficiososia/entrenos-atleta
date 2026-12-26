"use client";

import { useId } from "react";

import { useEntradaDeTrazos } from "@/components/forma/entrada-de-trazos";

import { DibujoDeInsignia, type InsigniaProps } from "./dibujo-de-insignia";

export type { EstadoDeInsignia, InsigniaProps, TamanoDeInsignia } from "./dibujo-de-insignia";

/**
 * Una insignia en una pantalla de cliente: el dibujo (`dibujo-de-insignia.tsx`,
 * con todas sus opciones) con su `id` propio y la celebración del desbloqueo.
 * Donde no se celebra nada y quien pinta es el servidor, `DibujoDeInsignia` a
 * secas: así el catálogo no se descarga.
 */
export function Insignia(props: InsigniaProps) {
  const id = `ins${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // La insignia está dibujada; el sello y el destello del desbloqueo se ponen encima solo si van a correr.
  const celebracion = useEntradaDeTrazos(props.desbloqueo ?? false);
  return <DibujoDeInsignia {...props} id={id} ref={celebracion} />;
}
