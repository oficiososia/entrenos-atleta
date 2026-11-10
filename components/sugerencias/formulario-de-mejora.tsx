"use client";

/**
 * TEMPORAL — el formulario de «Mandar una mejora» (QUITAR-SUGERENCIAS.md):
 * Fallo / Idea, el texto (obligatorio, contador hasta 1000) y la pantalla,
 * que llega rellena si se viene de una (`desde`, p. ej. desde la pantalla de
 * error). Al enviar, «¡Gracias! Le llega al equipo» y se vacía para otra.
 * Valida el servidor (`app/(app)/ajustes/mejora/actions.ts`).
 */
import { useActionState, useState } from "react";
import { CircleCheck } from "lucide-react";

import { mandarMejoraAction, type EstadoDeLaMejora } from "@/app/(app)/ajustes/mejora/actions";
import { Button } from "@/components/ui/button";
import { Campo, etiquetaClassName, textareaClassName } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import {
  MAX_TEXTO,
  MENSAJE_DE_FALLO,
  PANTALLAS,
  PANTALLA_GENERAL,
  TIPOS_DE_SUGERENCIA,
  type TipoDeSugerencia,
} from "@/lib/sugerencias/sugerencias";
import { cn } from "@/lib/utils";

export function FormularioDeMejora({
  tipoInicial,
  pantallaInicial,
  desde,
}: {
  tipoInicial: TipoDeSugerencia;
  pantallaInicial: string | null;
  desde: string | null;
}) {
  const [tipo, setTipo] = useState<TipoDeSugerencia>(tipoInicial);
  const [texto, setTexto] = useState("");
  const [estado, accion, pendiente] = useActionState<EstadoDeLaMejora, FormData>(async (previo, datos) => {
    // Sin red la action LANZA (no devuelve): se queda en el formulario con su
    // aviso y el texto escrito, en vez de caer a la pantalla de error.
    try {
      const r = await mandarMejoraAction(previo, datos);
      if (r?.ok) setTexto("");
      return r;
    } catch {
      return { ok: false, error: MENSAJE_DE_FALLO.otro };
    }
  }, null);

  const largo = texto.trim().length;
  const errorTexto = estado && !estado.ok && estado.campo === "texto" ? estado.error : undefined;
  const errorGeneral = estado && !estado.ok && estado.campo !== "texto" ? estado.error : undefined;

  return (
    <form action={accion} className="flex flex-col gap-5">
      <input type="hidden" name="tipo" value={tipo} />
      {desde ? <input type="hidden" name="desde" value={desde} /> : null}

      <div className="flex flex-col gap-1.5">
        <span className={etiquetaClassName} id="mejora-tipo">
          Qué es
        </span>
        {/* Dentro de una tarjeta blanca el carril de vidrio no se veía (pulido
            9-nov, C-30): aquí va en `surface-2` con su filete. */}
        <SelectorSegmentado
          opciones={TIPOS_DE_SUGERENCIA}
          valor={tipo}
          onCambio={setTipo}
          etiqueta="Qué es"
          className="border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] backdrop-blur-none"
        />
      </div>

      <Campo id="mejora-texto" etiqueta={tipo === "fallo" ? "Qué ha pasado" : "Qué se te ocurre"} error={errorTexto}>
        <textarea
          name="texto"
          required
          maxLength={MAX_TEXTO}
          rows={5}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={tipo === "fallo" ? "Toqué… y pasó…" : "Estaría bien que…"}
          className={textareaClassName}
        />
      </Campo>
      <p
        aria-live="polite"
        className={cn(
          "-mt-3.5 self-end text-[length:var(--fs-2)] tabular-nums",
          largo >= MAX_TEXTO ? "text-[color:var(--color-danger-text)]" : "text-[color:var(--color-fg-muted)]",
        )}
      >
        {largo}/{MAX_TEXTO}
      </p>

      <Campo id="mejora-pantalla" etiqueta="En qué pantalla">
        <Select name="pantalla" defaultValue={pantallaInicial ?? PANTALLA_GENERAL}>
          <option value={PANTALLA_GENERAL}>En general</option>
          {PANTALLAS.map((p) => (
            <option key={p.etiqueta} value={p.etiqueta}>
              {p.etiqueta}
            </option>
          ))}
        </Select>
      </Campo>

      {errorGeneral ? (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {errorGeneral}
        </p>
      ) : null}
      {estado?.ok ? (
        <p
          role="status"
          key={estado.enviadaEn}
          className="flex items-center gap-2 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-success-text)]"
        >
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          ¡Gracias! Le llega al equipo.
        </p>
      ) : null}

      <Button
        type="submit"
        variant="oro"
        size="lg"
        disabled={largo === 0 || pendiente}
        loading={pendiente}
        className="w-full sm:w-auto sm:self-start"
      >
        Enviar
      </Button>
    </form>
  );
}
