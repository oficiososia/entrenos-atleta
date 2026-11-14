"use client";

import { useState, useTransition } from "react";
import { Scale } from "lucide-react";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { Button } from "@/components/ui/button";
import { Casilla, casillaClassName } from "@/components/ui/casilla";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { diasEnPalabras } from "@/components/calendario/labels";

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
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ ESTA PANTALLA SE COMPONE ASÍ (rediseño por ancho, fase de rutas)
 * ─────────────────────────────────────────────────────────────────────────
 * ESTO ES UN FORMULARIO, no una baraja de tarjetas, y esa frase decide las
 * tres cosas que cambian aquí.
 *
 * 1. LA PRIMITIVA ES `<Prose>` (48ch = 509,17px medidos, a partir de 640px),
 *    la misma que `/objetivos` usa para su alta de carrera. Un formulario es
 *    texto seguido con huecos: manda la medida de lectura, no la del monitor.
 *    Se descartaron las otras dos a conciencia:
 *
 *      · `<Deck>` habría partido las seis preguntas en dos y tres columnas.
 *        Un formulario a varias columnas tiene orden de lectura ambiguo y se
 *        salta campos; además el bloque de gimnasio CRECE al marcarlo (añade
 *        siete casillas de día y nueve fichas de material), así que las
 *        columnas darían un salto de altura cada vez que se toca el
 *        interruptor. Y el propio `<Deck>` está documentado para «tarjetas
 *        IGUALES», que estas seis secciones no son.
 *      · `<MainAside>` pedía una pieza que MANDE y otra que ACOMPAÑE, y aquí
 *        no hay tal: las seis preguntas pesan lo mismo. El único candidato a
 *        acompañante era la barra de guardar, y puesta en la columna estrecha
 *        se quedaría arriba a la derecha, a ~1.200px por encima del final del
 *        formulario (`.mainAside` alinea a `start`, así que un `sticky` ahí
 *        dentro no tendría recorrido: la casilla mide lo que su contenido).
 *
 *    El precio, dicho en voz alta: a 1440px el formulario ocupa 509px de los
 *    1136 útiles y deja el resto libre a su derecha. Es deliberado —`<Prose>`
 *    no se centra a propósito— y es lo que corresponde a una pantalla cuyos
 *    controles TODOS tienen tamaño natural: el campo de horas son 96px, las
 *    fichas de material se ajustan a su texto y la tira de días mide 356px.
 *    Estirarlos era el defecto, no la cura.
 *
 * 2. LA TIRA DE SIETE DÍAS: siete píldoras redondas de 40 en UNA fila
 *    (pulido 9-nov, C-10); a 320 de ventana, 4 + 3 centradas. Ver
 *    `SelectorDias`.
 *
 * 3. LOS TEXTOS TIENEN MEDIDA. La línea más larga de toda la ruta era el
 *    «para qué» del bloque de horas: 98 caracteres en 592px a 1440px de
 *    ventana (tests/reports/anchos-BASE.json), o sea que la regla de los 90
 *    ya se incumplía ANTES del rediseño, con el `max-w-2xl` puesto. Las
 *    explicaciones se acotan a 60ch (`--layout-measure-desc`), que es el
 *    token que existe justo para una descripción bajo un título.
 *
 * Todo lo nuevo entra con prefijo `sm:`: por debajo de 640px esta pantalla es
 * píxel por píxel la que estaba calibrada.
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

function SelectorDias({
  valor,
  onChange,
  etiqueta,
}: {
  valor: number[];
  onChange: (dias: number[]) => void;
  etiqueta: string;
}) {
  return (
    /**
     * PULIDO 9-nov (C-10): LOS SIETE DÍAS EN UNA FILA. Antes eran casillas
     * estiradas a 75 px en una rejilla de 4 + 3 con la octava celda vacía, y
     * salía tres veces en la pantalla. Ahora cada día es una píldora redonda
     * de `--control-chip` (40) con la diana a 44 por el `::after`: 7 × 40 +
     * 6 × 4 = 304 px, que caben en la tarjeta desde 360 de ventana. La fila se
     * mide por su CONTENEDOR (`@container`), no por la ventana: si la tarjeta
     * no llega a 304 (320 de ventana), los días van 4 + 3 con la segunda fila
     * centrada bajo la primera, sin hueco al final.
     */
    <div className="@container">
      <div
        className="flex max-w-[calc(4*var(--control-chip)+3*0.75rem)] flex-wrap justify-center gap-x-3 gap-y-2 @min-[304px]:max-w-none @min-[304px]:justify-start @min-[304px]:gap-1 @min-[340px]:gap-2"
        role="group"
        aria-label={etiqueta}
      >
        {DIAS.map((dia) => (
          <Casilla
            key={dia.n}
            aria-label={dia.largo}
            activa={valor.includes(dia.n)}
            className="relative size-[var(--control-chip)] min-h-0 shrink-0 rounded-[var(--radio-pildora)] px-0 after:absolute after:-inset-0.5 after:content-['']"
            onClick={() =>
              onChange(
                valor.includes(dia.n)
                  ? valor.filter((d) => d !== dia.n)
                  : [...valor, dia.n].sort((a, b) => a - b),
              )
            }
          >
            {dia.corto}
          </Casilla>
        ))}
      </div>
      {/* Lo marcado, en palabras, a la vista y para el lector. */}
      <p className="mt-2 text-[length:var(--fs-3)] text-[color:var(--color-fg-muted)]" aria-live="polite">
        {diasEnPalabras(valor)}
      </p>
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
        <Casilla
          key={o.clave}
          activa={valor[o.clave] === true}
          onClick={() => onChange({ ...valor, [o.clave]: !valor[o.clave] })}
        >
          {o.texto}
        </Casilla>
      ))}
    </div>
  );
}

function CampoNumero({
  id,
  valor,
  onChange,
  unidad,
  max = 40,
  step = 0.5,
}: {
  id: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  unidad: string;
  max?: number;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      {/* El campo del handoff, sin las flechas nativas del número: en el
          móvil se escribe con el teclado decimal, y en escritorio las flechas
          eran un control de 8 px que nadie usa. */}
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step={step}
        placeholder="—"
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="w-24 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <span className="text-sm text-[color:var(--color-fg-muted)]">{unidad}</span>
    </div>
  );
}

function Bloque({
  icono: Icono,
  titulo,
  porQue,
  children,
}: {
  icono: ComponenteIcono;
  titulo: string;
  porQue: string;
  children: React.ReactNode;
}) {
  return (
    // Cada pregunta, su tarjeta de vidrio (Amanecer, 2-nov-2026); hasta
    // entonces iban seguidas, separadas por un filete.
    <section className="vidrio flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {/* Icono SUELTO (rediseño premium), de 20 y en gris en las seis
            tarjetas (pulido 9-nov, C-12): tintar solo Piscina y Material hacía
            que dos de seis parecieran de otra familia. */}
        <span className="mt-px flex shrink-0 text-[color:var(--color-fg-subtle)]">
          <Icono className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">{titulo}</h2>
          {/* Aquí vivía la peor línea de la ruta: el «para qué» del bloque de
              horas daba 98 caracteres en 592px a 1440px de ventana, con el
              `max-w-2xl` todavía puesto. 60ch (`--layout-measure-desc`) es el
              token pensado exactamente para esto —una descripción debajo de un
              título— y con la fuente de 14px de este `<p>` sale a ~420px y
              ~60 caracteres por línea. En `sm:` para no tocar el móvil, donde
              el texto ya solo dispone de 328px (358 menos el icono de 18 y su
              hueco de 12). */}
          <p className="mt-0.5 text-sm leading-relaxed text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
            {porQue}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

/* ── Formulario ──────────────────────────────────────────────────────────── */

export function FormularioMiSemana({
  iniciales,
  grupoQueManda = null,
}: {
  iniciales: ValoresIniciales;
  /** Su grupo, si sus días y horas los marca el grupo (`lib/athlete/dias-horas-del-grupo.ts`). */
  grupoQueManda?: string | null;
}) {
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
  // Hay cambios sin guardar: «Guardar» se pega abajo (plan de intuitividad, P5).
  const [cambiado, setCambiado] = useState(false);
  const [motivo, setMotivo] = useState<string | null>(null);
  const [guardando, startTransition] = useTransition();

  function tocar<T>(set: (v: T) => void) {
    return (v: T) => {
      setEstado("limpio");
      setCambiado(true);
      set(v);
    };
  }

  // De grupo: días y horas no son suyos; se guardan tal cual estaban.
  const faltaObjetivo = !grupoQueManda && (objetivo === null || objetivo <= 0);
  const sinDias = !grupoQueManda && dias.length === 0;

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
      if (r.ok) setCambiado(false);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {grupoQueManda ? (
        <Bloque
          icono={iconoNexo("calendario")}
          titulo="Tus días y tus horas"
          porQue={`Los marca tu grupo «${grupoQueManda}».`}
        >
          {null}
        </Bloque>
      ) : (
      <>
      <Bloque
        icono={iconoNexo("calendario")}
        titulo="¿Qué días puedes entrenar?"
        porQue="Cuántas sesiones caben y en qué día."
      >
        <SelectorDias valor={dias} onChange={tocar(setDias)} etiqueta="Días disponibles" />
        {sinDias && (
          <p className="text-xs text-[color:var(--color-danger-text)]">Marca al menos un día.</p>
        )}
      </Bloque>

      <Bloque
        icono={iconoNexo("tiempo")}
        titulo="¿Cuántas horas en una semana normal?"
        porQue="De aquí sale el reparto entre nadar, bici y correr."
      >
        <label htmlFor="horas-objetivo" className="sr-only">
          Horas semanales objetivo
        </label>
        <CampoNumero
          id="horas-objetivo"
          valor={objetivo}
          onChange={tocar(setObjetivo)}
          unidad="horas"
        />

        <div className="flex flex-wrap gap-6">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-minimo"
              className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]"
            >
              Semana floja
            </label>
            <CampoNumero
              id="horas-minimo"
              valor={minimo}
              onChange={tocar(setMinimo)}
              unidad="h"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="horas-maximo"
              className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]"
            >
              Semana más dura
            </label>
            <CampoNumero
              id="horas-maximo"
              valor={maximo}
              onChange={tocar(setMaximo)}
              unidad="h"
            />
          </div>
        </div>
      </Bloque>
      </>
      )}

      <Bloque
        icono={iconoNexo("fuerza")}
        titulo="Gimnasio"
        porQue="Sin marcarlo, tu plan no lleva fuerza."
      >
        <button
          type="button"
          role="switch"
          aria-checked={gimnasio}
          onClick={() => tocar(setGimnasio)(!gimnasio)}
          className={cn(casillaClassName(gimnasio), "self-start")}
        >
          <Icon name="fuerza" className="size-4 shrink-0" aria-hidden />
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
              <p className="text-sm text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
                ¿Qué material tienes?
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
        icono={iconoNexo("natacion")}
        titulo="Piscina"
        porQue="Para que el nado caiga en día de piscina."
      >
        <div className="flex flex-col gap-2">
          <p className="text-sm text-[color:var(--color-fg-muted)]">¿Qué días tienes acceso?</p>
          <SelectorDias
            valor={diasPiscina}
            onChange={tocar(setDiasPiscina)}
            etiqueta="Días con piscina"
          />
          <p className="text-xs text-[color:var(--color-fg-subtle)]">
            Déjalo vacío si puedes cualquier día.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm text-[color:var(--color-fg-muted)]">¿De cuánto es el vaso?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Longitud del vaso">
            {VASOS.map((m) => (
              <Casilla
                key={m}
                activa={vaso === m}
                onClick={() => tocar(setVaso)(vaso === m ? null : m)}
              >
                {m} m
              </Casilla>
            ))}
          </div>
        </div>
      </Bloque>

      <Bloque
        icono={iconoNexo("ciclismo")}
        titulo="Material"
        porQue="Lo que tienes para bici y carrera."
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
        porQue="Para pasar tu FTP a vatios por kilo."
      >
        <label htmlFor="peso" className="sr-only">
          Peso en kilos
        </label>
        <CampoNumero
          id="peso"
          valor={peso}
          onChange={tocar(setPeso)}
          unidad="kg"
          max={250}
          step={0.1}
        />
      </Bloque>

      {/* EL BOTÓN QUE CIERRA EL FORMULARIO: una barra a todo el ancho de
          `<Prose>` (no una píldora a la izquierda, que se leía como acción
          secundaria siendo la ÚNICA de la pantalla), en oro desde Amanecer
          (2-nov-2026): es el gesto principal de la pantalla, la píldora
          de `variant="oro" size="lg"`. Con cambios sin guardar se queda
          PEGADO abajo, sobre la barra de pestañas (plan de intuitividad, P5):
          antes había que bajar cinco tarjetas para encontrarlo. */}
      <div className={cn("pt-2", cambiado && "sticky bottom-3 z-10")}>
        <Button variant="oro" size="lg" onClick={guardar} disabled={guardando || sinDias || faltaObjetivo} className="w-full">
          {guardando ? "Guardando…" : "Guardar"}
        </Button>
      </div>
      <div className="flex flex-col gap-3">

        {/* El estado se dice, no se insinúa: un guardado que falla en silencio
            es peor que no guardar. */}
        <div aria-live="polite">
          {estado === "guardado" && (
            <p className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-success-text)]">
              <Icon name="hecho" className="size-4 shrink-0" aria-hidden />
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
