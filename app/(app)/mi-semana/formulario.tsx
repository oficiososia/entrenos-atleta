"use client";

import { useState, useTransition } from "react";
import {
  Bike,
  CalendarDays,
  Check,
  Clock,
  Dumbbell,
  Scale,
  Waves,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { guardarMiSemana } from "./actions";

/**
 * «Mi semana» — lo que el atleta sabe y el motor de periodización necesita.
 *
 * El reto de esta pantalla no es tener los campos, es que no dé pereza. Tres
 * decisiones para eso:
 *
 *  · Lo que DECIDE el plan va primero y siempre visible; el material va después
 *    y solo aparece cuando aplica (el de gimnasio, únicamente si hace fuerza).
 *  · El material son fichas que se tocan, no listas de casillas con etiqueta:
 *    quince casillas verticales asustan, quince fichas se barren de un vistazo.
 *  · Cada sección dice PARA QUÉ sirve, en una línea. Nadie rellena esto por
 *    gusto, pero sí cuando entiende que de ahí sale su plan.
 */

export type Material = Record<string, boolean>;

export type ValoresIniciales = {
  diasDisponibles: number[];
  horasObjetivo: number | null;
  horasMinimo: number | null;
  horasMaximo: number | null;
  haceGimnasio: boolean;
  diasGimnasio: number[];
  diasPiscina: number[];
  largoVaso: 25 | 33 | 50 | null;
  pesoKg: number | null;
  material: Material;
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

/** Lo que filtra los ejercicios de fuerza en `assign-strength-sessions.ts`. */
const MATERIAL_GIMNASIO = [
  { clave: "barra", texto: "Barra" },
  { clave: "mancuernas", texto: "Mancuernas" },
  { clave: "maquina", texto: "Máquinas" },
  { clave: "polea", texto: "Polea" },
  { clave: "gomas", texto: "Gomas" },
  { clave: "cajon", texto: "Cajón" },
  { clave: "comba", texto: "Comba" },
  { clave: "barra_fija", texto: "Barra fija" },
  { clave: "rueda", texto: "Rueda" },
] as const;

const MATERIAL_CAMPO = [
  { clave: "rodillo", texto: "Rodillo" },
  { clave: "bici_exterior", texto: "Bici de carretera" },
  { clave: "potenciometro", texto: "Potenciómetro" },
  { clave: "pulsometro", texto: "Pulsómetro" },
  { clave: "cinta", texto: "Cinta de correr" },
  { clave: "entorno_cuestas", texto: "Cuestas cerca de casa" },
] as const;

const VASOS = [25, 33, 50] as const;

/* ── Piezas ──────────────────────────────────────────────────────────────── */

function Ficha({
  activa,
  onClick,
  children,
  color = "var(--color-brand)",
  ancho = "auto",
}: {
  activa: boolean;
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
  ancho?: "auto" | "cuadrada";
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      style={activa ? { borderColor: color, color } : undefined}
      className={cn(
        // 44px de alto: es lo que más se toca de la pantalla.
        "min-h-11 rounded-lg border text-sm transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-brand)]",
        ancho === "cuadrada" ? "h-11 w-full" : "px-3.5",
        activa
          ? "bg-[color:var(--color-surface-2)] font-medium"
          : "border-[color:var(--color-border)] text-[color:var(--color-fg-subtle)] hover:border-[color:var(--color-fg-subtle)]",
      )}
    >
      {children}
    </button>
  );
}

function SelectorDias({
  valor,
  onChange,
  etiqueta,
  color,
}: {
  valor: number[];
  onChange: (dias: number[]) => void;
  etiqueta: string;
  color?: string;
}) {
  return (
    <div className="grid grid-cols-7 gap-2" role="group" aria-label={etiqueta}>
      {DIAS.map((dia) => (
        <span key={dia.n} aria-label={dia.largo}>
          <Ficha
            activa={valor.includes(dia.n)}
            color={color}
            ancho="cuadrada"
            onClick={() =>
              onChange(
                valor.includes(dia.n)
                  ? valor.filter((d) => d !== dia.n)
                  : [...valor, dia.n].sort((a, b) => a - b),
              )
            }
          >
            {dia.corto}
          </Ficha>
        </span>
      ))}
    </div>
  );
}

function FichasMaterial({
  opciones,
  valor,
  onChange,
  etiqueta,
}: {
  opciones: ReadonlyArray<{ clave: string; texto: string }>;
  valor: Material;
  onChange: (m: Material) => void;
  etiqueta: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <Ficha
          key={o.clave}
          activa={valor[o.clave] === true}
          onClick={() => onChange({ ...valor, [o.clave]: !valor[o.clave] })}
        >
          {o.texto}
        </Ficha>
      ))}
    </div>
  );
}

function CampoNumero({
  id,
  valor,
  onChange,
  unidad,
  placeholder,
  max = 40,
  step = 0.5,
}: {
  id: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  unidad: string;
  placeholder?: string;
  max?: number;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step={step}
        placeholder={placeholder}
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={cn(
          "h-11 w-24 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3",
          "text-base tabular-nums text-[color:var(--color-fg)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-brand)]",
        )}
      />
      <span className="text-sm text-[color:var(--color-fg-muted)]">{unidad}</span>
    </div>
  );
}

function Bloque({
  icono: Icono,
  color = "var(--color-brand)",
  titulo,
  porQue,
  children,
}: {
  icono: LucideIcon;
  color?: string;
  titulo: string;
  porQue: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `color-mix(in oklab, ${color} 12%, transparent)`, color }}
        >
          <Icono className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[color:var(--color-fg)]">{titulo}</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
            {porQue}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

/* ── Formulario ──────────────────────────────────────────────────────────── */

const NATACION = "var(--color-discipline-natacion)";
const CICLISMO = "var(--color-discipline-ciclismo)";

export function FormularioMiSemana({ iniciales }: { iniciales: ValoresIniciales }) {
  const [dias, setDias] = useState(iniciales.diasDisponibles);
  const [objetivo, setObjetivo] = useState(iniciales.horasObjetivo);
  const [minimo, setMinimo] = useState(iniciales.horasMinimo);
  const [maximo, setMaximo] = useState(iniciales.horasMaximo);
  const [gimnasio, setGimnasio] = useState(iniciales.haceGimnasio);
  const [diasGim, setDiasGim] = useState(iniciales.diasGimnasio);
  const [diasPiscina, setDiasPiscina] = useState(iniciales.diasPiscina);
  const [vaso, setVaso] = useState<25 | 33 | 50 | null>(iniciales.largoVaso);
  const [peso, setPeso] = useState(iniciales.pesoKg);
  const [material, setMaterial] = useState<Material>(iniciales.material);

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
        largoVaso: vaso,
        pesoKg: peso,
        material,
      });

      setEstado(r.ok ? "guardado" : "error");
      setMotivo(r.ok ? null : r.motivo);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Bloque
        icono={CalendarDays}
        titulo="¿Qué días puedes entrenar?"
        porQue="Decide cuántas sesiones caben y en qué día cae cada una. Si no lo dices, tu plan da por hecho que puedes los siete."
      >
        <SelectorDias valor={dias} onChange={tocar(setDias)} etiqueta="Días disponibles" />
        {sinDias && (
          <p className="text-xs text-[color:var(--color-danger-text)]">Marca al menos un día.</p>
        )}
      </Bloque>

      <Bloque
        icono={Clock}
        titulo="¿Cuántas horas en una semana normal?"
        porQue="De aquí sale todo el reparto entre nadar, bici y correr. Sin este dato tu plan se calcula como si entrenaras siete horas."
      >
        <label htmlFor="horas-objetivo" className="sr-only">
          Horas semanales objetivo
        </label>
        <CampoNumero
          id="horas-objetivo"
          valor={objetivo}
          onChange={tocar(setObjetivo)}
          unidad="horas"
          placeholder="8"
        />

        <div className="flex flex-wrap gap-6">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-minimo"
              className="text-xs font-medium text-[color:var(--color-fg-muted)]"
            >
              Semana floja
            </label>
            <CampoNumero
              id="horas-minimo"
              valor={minimo}
              onChange={tocar(setMinimo)}
              unidad="h"
              placeholder="5"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-maximo"
              className="text-xs font-medium text-[color:var(--color-fg-muted)]"
            >
              Semana más dura
            </label>
            <CampoNumero
              id="horas-maximo"
              valor={maximo}
              onChange={tocar(setMaximo)}
              unidad="h"
              placeholder="12"
            />
          </div>
        </div>
        <p className="text-xs text-[color:var(--color-fg-subtle)]">
          El techo evita que una semana de carga se te vaya de las manos. Hoy, sin él, no hay tope.
        </p>
      </Bloque>

      <Bloque
        icono={Dumbbell}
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

        {/* El material solo aparece si hace fuerza: nueve fichas más para quien
            ha dicho que no va al gimnasio es puro relleno. */}
        {gimnasio && (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-sm text-[color:var(--color-fg-muted)]">¿Qué días vas?</p>
              <SelectorDias
                valor={diasGim}
                onChange={tocar(setDiasGim)}
                etiqueta="Días de gimnasio"
              />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm text-[color:var(--color-fg-muted)]">
                ¿Qué tienes? Con esto se eligen los ejercicios que puedes hacer de verdad.
              </p>
              <FichasMaterial
                opciones={MATERIAL_GIMNASIO}
                valor={material}
                onChange={tocar(setMaterial)}
                etiqueta="Material de gimnasio"
              />
            </div>
          </>
        )}
      </Bloque>

      <Bloque
        icono={Waves}
        color={NATACION}
        titulo="Piscina"
        porQue="Si el nado cae un día sin piscina, no te sirve de nada."
      >
        <div className="flex flex-col gap-2">
          <p className="text-sm text-[color:var(--color-fg-muted)]">¿Qué días tienes acceso?</p>
          <SelectorDias
            valor={diasPiscina}
            onChange={tocar(setDiasPiscina)}
            etiqueta="Días con piscina"
            color={NATACION}
          />
          <p className="text-xs text-[color:var(--color-fg-subtle)]">
            Déjalo vacío si puedes cualquier día.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm text-[color:var(--color-fg-muted)]">¿De cuánto es el vaso?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Longitud del vaso">
            {VASOS.map((m) => (
              <Ficha
                key={m}
                activa={vaso === m}
                color={NATACION}
                onClick={() => tocar(setVaso)(vaso === m ? null : m)}
              >
                {m} m
              </Ficha>
            ))}
          </div>
        </div>
      </Bloque>

      <Bloque
        icono={Bike}
        color={CICLISMO}
        titulo="Material"
        porQue="Lo que tienes para bici y carrera. Condiciona qué sesiones se te pueden mandar."
      >
        <FichasMaterial
          opciones={MATERIAL_CAMPO}
          valor={material}
          onChange={tocar(setMaterial)}
          etiqueta="Material de bici y carrera"
        />
      </Bloque>

      <Bloque
        icono={Scale}
        titulo="Tu peso"
        porQue="Traduce tu FTP a vatios por kilo, que es la moneda con la que se prescribe la bici."
      >
        <label htmlFor="peso" className="sr-only">
          Peso en kilos
        </label>
        <CampoNumero
          id="peso"
          valor={peso}
          onChange={tocar(setPeso)}
          unidad="kg"
          placeholder="70"
          max={250}
          step={0.1}
        />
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
