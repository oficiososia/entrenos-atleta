/**
 * LOS TRES ESTADOS DE LAS CURVAS en las pantallas de detalle, los mismos de
 * siempre (ver `EstadoDePicos`): la primera vez, «Calculando tus curvas…» con
 * su sondeo; un fallo, el aviso con «Reintentar»; y la copia guardada que se
 * está poniendo al día, con su fecha. Este último va AL FINAL de la pantalla:
 * al aparecer no empuja nada.
 */
import { Loader2 } from "lucide-react";

import type { LecturaDePicos } from "@/lib/actividades/cached-queries";
import { EstadoDePicos } from "./estado-de-picos";
import { fechaCorta } from "./formatos";
import s from "./analitica.module.css";

/** Sin curvas: calculando por primera vez, o el fallo. */
export function AvisoDeCurvas({ lectura }: { lectura: Extract<LecturaDePicos, { ok: false }> }) {
  return (
    <div className={s.detalle}>
      <EstadoDePicos modo={lectura.calculando ? "calculando" : "error"} tarjeta />
    </div>
  );
}

/** Con curvas guardadas de otro día: lo dice y sigue preguntando hasta que llegan las nuevas. */
export function CurvasAlDia({ lectura }: { lectura: Extract<LecturaDePicos, { ok: true }> }) {
  if (!lectura.actualizadoEl) return null;
  return (
    <>
      <p className={s.aviso} role="status">
        <Loader2 className={`animate-spin motion-reduce:animate-none ${s.giro}`} aria-hidden />
        <span>Curvas actualizadas el {fechaCorta(lectura.actualizadoEl)} · poniéndose al día</span>
      </p>
      <EstadoDePicos modo="al-dia" />
    </>
  );
}
