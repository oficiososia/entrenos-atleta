"use client";

import { useState, useTransition } from "react";
import { Check, Dumbbell, Waves } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { guardarMiSemana } from "./actions";

/**
 * «Mi semana» — lo que el atleta sabe y el motor de periodización necesita.
 *
 * Cada pregunta dice PARA QUÉ sirve. No es adorno: nadie rellena un formulario
 * de siete campos por gusto, pero sí cuando entiende que de ahí sale su plan.
 * Y dos de estos campos hoy se asumen EN SILENCIO —los días disponibles y el
 * techo de horas—, así que el plan sale mal sin que nadie se entere.
 */

export type ValoresIniciales = {
  diasDisponibles: number[];
  horasObjetivo: number | null;
  horasMinimo: number | null;
  horasMaximo: number | null;
  haceGimnasio: boolean;
  diasGimnasio: number[];
  diasPiscina: number[];
};

/** 1 = lunes … 7 = domingo, como en la base. */
const DIAS = [
  { n: 1, corto: "L", largo: "lunes" },
  { n: 2, corto: "M", largo: "martes" },
  { n: 3, corto: "X", largo: "miércoles" },
  { n: 4, corto: "J", largo: "jueves" },
  { n: 5, corto: "V", largo: "viernes" },
  { n: 6, corto: "S", largo: "sábado" },
  { n: 7, corto: "D", largo: "domingo" },
] as const;

function SelectorDias({
  valor,
  onChange,
  etiqueta,
  color = "var(--color-brand)",
}: {
  valor: number[];
  onChange: (dias: number[]) => void;
  etiqueta: string;
  color?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
      {DIAS.map((dia) => {
        const activo = valor.includes(dia.n);
        return (
          <button
            key={dia.n}
            type="button"
            aria-pressed={activo}
            aria-label={dia.largo}
            onClick={() =>
              onChange(
                activo ? valor.filter((d) => d !== dia.n) : [...valor, dia.n].sort((a, b) => a - b),
              )
            }
            style={activo ? { borderColor: color, color } : undefined}
            className={cn(
              // 44px: es el control que más se toca de la pantalla.
              "size-11 rounded-lg border text-sm font-medium transition-colors duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-brand)]",
              activo
                ? "bg-[color:var(--color-surface-2)]"
                : "border-[color:var(--color-border)] text-[color:var(--color-fg-subtle)] hover:border-[color:var(--color-fg-subtle)]",
            )}
          >
            {dia.corto}
          </button>
        );
      })}
    </div>
  );
}

function CampoHoras({
  id,
  valor,
  onChange,
  placeholder,
}: {
  id: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        max={40}
        step={0.5}
        placeholder={placeholder}
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={cn(
          "h-11 w-24 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3",
          "text-base tabular-nums text-[color:var(--color-fg)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-brand)]",
        )}
      />
      <span className="text-sm text-[color:var(--color-fg-muted)]">horas</span>
    </div>
  );
}

function Bloque({
  titulo,
  porQue,
  children,
}: {
  titulo: string;
  porQue: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6 first:border-t-0 first:pt-0">
      <div>
        <h2 className="text-base font-semibold text-[color:var(--color-fg)]">{titulo}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
          {porQue}
        </p>
      </div>
      {children}
    </section>
  );
}

export function FormularioMiSemana({ iniciales }: { iniciales: ValoresIniciales }) {
  const [dias, setDias] = useState(iniciales.diasDisponibles);
  const [objetivo, setObjetivo] = useState(iniciales.horasObjetivo);
  const [minimo, setMinimo] = useState(iniciales.horasMinimo);
  const [maximo, setMaximo] = useState(iniciales.horasMaximo);
  const [gimnasio, setGimnasio] = useState(iniciales.haceGimnasio);
  const [diasGim, setDiasGim] = useState(iniciales.diasGimnasio);
  const [diasPiscina, setDiasPiscina] = useState(iniciales.diasPiscina);

  const [estado, setEstado] = useState<"limpio" | "guardado" | "error">("limpio");
  const [motivo, setMotivo] = useState<string | null>(null);
  const [guardando, startTransition] = useTransition();

  function tocar<T>(set: (v: T) => void) {
    return (v: T) => {
      setEstado("limpio");
      set(v);
    };
  }

  const faltaObjetivo = objetivo === null || objetivo <= 0;
  const sinDias = dias.length === 0;

  function guardar() {
    startTransition(async () => {
      const r = await guardarMiSemana({
        diasDisponibles: dias,
        horasObjetivo: objetivo ?? 0,
        horasMinimo: minimo,
        horasMaximo: maximo,
        haceGimnasio: gimnasio,
        diasGimnasio: gimnasio ? diasGim : [],
        diasPiscina,
      });

      setEstado(r.ok ? "guardado" : "error");
      setMotivo(r.ok ? null : r.motivo);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Bloque
        titulo="¿Qué días puedes entrenar?"
        porQue="Decide cuántas sesiones caben en tu semana y en qué día cae cada una. Si no lo dices, tu plan da por hecho que puedes los siete."
      >
        <SelectorDias valor={dias} onChange={tocar(setDias)} etiqueta="Días disponibles" />
        {sinDias && (
          <p className="text-xs text-[color:var(--color-danger-text)]">
            Marca al menos un día.
          </p>
        )}
      </Bloque>

      <Bloque
        titulo="¿Cuántas horas entrenas en una semana normal?"
        porQue="Es el dato del que sale todo el reparto entre nadar, bici y correr. Sin él, tu plan se calcula como si entrenaras siete horas."
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="horas-objetivo" className="sr-only">
            Horas semanales objetivo
          </label>
          <CampoHoras
            id="horas-objetivo"
            valor={objetivo}
            onChange={tocar(setObjetivo)}
            placeholder="8"
          />
          {faltaObjetivo && (
            <p className="text-xs text-[color:var(--color-fg-subtle)]">
              Cuenta el tiempo en movimiento, sin vestuarios ni desplazamientos.
            </p>
          )}
        </div>
      </Bloque>

      <Bloque
        titulo="Tu semana floja y tu semana más dura"
        porQue="Marcan el suelo y el techo. El techo evita que una semana de carga se te vaya de las manos; hoy, si no está, no hay tope."
      >
        <div className="flex flex-wrap gap-6">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-minimo"
              className="text-xs font-medium text-[color:var(--color-fg-muted)]"
            >
              Como mínimo
            </label>
            <CampoHoras id="horas-minimo" valor={minimo} onChange={tocar(setMinimo)} placeholder="5" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-maximo"
              className="text-xs font-medium text-[color:var(--color-fg-muted)]"
            >
              Como máximo
            </label>
            <CampoHoras id="horas-maximo" valor={maximo} onChange={tocar(setMaximo)} placeholder="12" />
          </div>
        </div>
      </Bloque>

      <Bloque
        titulo="Gimnasio"
        porQue="Si no lo marcas, tu plan no llevará sesiones de fuerza."
      >
        <button
          type="button"
          role="switch"
          aria-checked={gimnasio}
          onClick={() => tocar(setGimnasio)(!gimnasio)}
          className={cn(
            "inline-flex min-h-11 items-center gap-2.5 self-start rounded-full border px-4 text-sm transition-colors duration-200",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-brand)]",
            gimnasio
              ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-soft)] font-medium text-[color:var(--color-brand-text)]"
              : "border-[color:var(--color-border)] text-[color:var(--color-fg-muted)]",
          )}
        >
          <Dumbbell className="size-4 shrink-0" aria-hidden />
          {gimnasio ? "Sí hago fuerza" : "No hago fuerza"}
        </button>

        {gimnasio && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-[color:var(--color-fg-muted)]">¿Qué días vas?</p>
            <SelectorDias valor={diasGim} onChange={tocar(setDiasGim)} etiqueta="Días de gimnasio" />
          </div>
        )}
      </Bloque>

      <Bloque
        titulo="Piscina"
        porQue="Los días que tienes acceso. Si el nado cae un día sin piscina, no te sirve de nada."
      >
        <SelectorDias
          valor={diasPiscina}
          onChange={tocar(setDiasPiscina)}
          etiqueta="Días con piscina"
          color="var(--color-discipline-natacion)"
        />
        <p className="inline-flex items-center gap-1.5 text-xs text-[color:var(--color-fg-subtle)]">
          <Waves className="size-3.5 shrink-0" aria-hidden />
          Déjalo vacío si tienes piscina cualquier día.
        </p>
      </Bloque>

      <div className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6">
        <Button
          onClick={guardar}
          disabled={guardando || sinDias || faltaObjetivo}
          className="min-h-11"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </Button>

        {/* El estado se dice, no se insinúa: un guardado que falla en silencio
            es peor que no guardar. */}
        <div aria-live="polite">
          {estado === "guardado" && (
            <p className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-success-text)]">
              <Check className="size-4 shrink-0" aria-hidden />
              Guardado. Tu entrenador lo verá al hacer tu próximo plan.
            </p>
          )}
          {estado === "error" && motivo && (
            <p className="rounded-lg border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 p-3 text-sm text-[color:var(--color-fg)]">
              {motivo}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
