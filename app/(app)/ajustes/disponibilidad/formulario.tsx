"use client";

import { useState, useTransition } from "react";
import { Scale } from "lucide-react";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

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
 * 2. LA TIRA DE SIETE DÍAS VUELVE A SER CUADRADA. Medido: a 390px cada
 *    casilla mide 44,3 × 44px —un cuadrado, que es como se lee un día— y a
 *    672px se estiraba a 88 × 44, un rectángulo 2:1 que ya no parece una
 *    casilla de calendario. La altura estaba clavada (`h-11`) y el ancho era
 *    `w-full`, así que crecía sola. Ahora la REJILLA tiene tope: 7 × 44px de
 *    casilla + 6 × 8px de hueco = 356px, escrito con `--touch` para que el
 *    día siga siendo exactamente un objetivo táctil. Ver `SelectorDias`.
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

function Ficha({
  activa,
  onClick,
  children,
  color = "var(--color-fg-subtle)",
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
    /**
     * EL TOPE DE 356px ES LA CASILLA CUADRADA, no un ancho estético.
     *
     * `Ficha ancho="cuadrada"` es `h-11 w-full`: la altura está clavada en
     * 44px y el ancho lo pone la rejilla. Medido en la línea base: a 390px de
     * ventana la tira dispone de 358px y cada casilla sale a 44,3 × 44px —un
     * cuadrado—, pero a 672px (el viejo `max-w-2xl`) salía a 88 × 44 y a los
     * 1136px útiles de `<Page>` habría llegado a ~155 × 44. Siete rectángulos
     * 3:1 con una letra dentro dejan de leerse como los siete días.
     *
     * La cuenta del tope: 7 casillas × `--touch` (44px) + 6 huecos × 0.5rem
     * (el `gap-2`) = 308 + 48 = 356px. Se escribe con el token y no con el
     * número para que, si algún día el suelo táctil cambia, la tira siga
     * siendo exactamente siete objetivos táctiles y no una cifra congelada.
     *
     * Entra en `sm:` por dos razones: por debajo de 640px no se toca nada, y
     * además el tope solo empieza a morder cuando hay más de 356px para la
     * tira — a 390px de ventana hay 358, o sea que aun sin el prefijo el
     * móvil se movería 2px. Con `sm:` no se mueve ninguno.
     */
    <div
      className="grid grid-cols-7 gap-2 sm:max-w-[calc(7*var(--touch)+6*0.5rem)]"
      role="group"
      aria-label={etiqueta}
    >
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
  color = "var(--color-fg-subtle)",
  titulo,
  porQue,
  children,
}: {
  icono: ComponenteIcono;
  color?: string;
  titulo: string;
  porQue: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        {/* Icono SUELTO (rediseño premium): sin el cuadradito tintado. Lleva
            el color del bloque solo cuando es una disciplina (piscina, bici). */}
        <span className="mt-[3px] flex shrink-0" style={{ color }}>
          <Icono className="size-[18px]" aria-hidden />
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

const NATACION = "var(--color-discipline-natacion)";
const CICLISMO = "var(--color-discipline-ciclismo)";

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
  const [motivo, setMotivo] = useState<string | null>(null);
  const [guardando, startTransition] = useTransition();

  function tocar<T>(set: (v: T) => void) {
    return (v: T) => {
      setEstado("limpio");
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
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {grupoQueManda ? (
        <Bloque
          icono={iconoNexo("calendario")}
          titulo="Tus días y tus horas"
          porQue={`Los marca tu grupo «${grupoQueManda}». Si te cambia la semana, díselo a tu entrenador.`}
        >
          {null}
        </Bloque>
      ) : (
      <>
      <Bloque
        icono={iconoNexo("calendario")}
        titulo="¿Qué días puedes entrenar?"
        porQue="Decide cuántas sesiones caben y en qué día cae cada una. Si no lo dices, tu plan da por hecho que puedes los siete."
      >
        <SelectorDias valor={dias} onChange={tocar(setDias)} etiqueta="Días disponibles" />
        {sinDias && (
          <p className="text-xs text-[color:var(--color-danger-text)]">Marca al menos un día.</p>
        )}
      </Bloque>

      <Bloque
        icono={iconoNexo("tiempo")}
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
        {/* 88 caracteres de una tacada: sin tope caben en UNA línea en cuanto
            hay 560px, que es lo que pasa desde 640px de ventana para arriba.
            Rozaba la regla de los 90 sin llegar a romperla; con 60ch parte en
            dos y se lee. */}
        <p className="text-xs text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
          El techo evita que una semana de carga se te vaya de las manos. Hoy, sin él, no hay tope.
        </p>
      </Bloque>
      </>
      )}

      <Bloque
        icono={iconoNexo("fuerza")}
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
              ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-solid)] font-medium text-[color:var(--color-brand-fg)]"
              : "border-[color:var(--color-border)] text-[color:var(--color-fg-muted)]",
          )}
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
        icono={iconoNexo("natacion")}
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
        icono={iconoNexo("ciclismo")}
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
        {/* EL BOTÓN QUE CIERRA EL FORMULARIO: BARRA, COMO EN EL MÓVIL.

            Aquí hubo dos defectos (HALLAZGOS §6) y una sobrecorrección, y las
            tres cosas conviene dejarlas escritas porque la buena es la de en
            medio.

            · El defecto que SÍ era defecto: `min-h-11` ANULABA el `lg:h-9` de
              `button.tsx:63`. El tamaño `md` del componente ya es `h-11 px-4
              text-sm lg:h-9` —44px de suelo táctil mientras hay dedo, 36px de
              densidad de ratón—, y un `min-height` de 44 gana siempre a un
              `height` de 36, así que en escritorio este botón seguía midiendo
              44px. Quitarlo no mueve un píxel por debajo de 1024 y devuelve la
              densidad de arriba. Se queda quitado.

            · La sobrecorrección: `sm:self-start`. Nació de que el botón se
              estiraba a los 672px del viejo `max-w-2xl`, y era verdad. Pero el
              remedio se aplicó al botón cuando el problema estaba en el
              contenedor, y a `<Prose>` le tocó DESPUÉS bajar de 68ch a 48ch,
              que es lo que de verdad lo arreglaba. Con `self-start` el
              resultado medido a 1440 era un botón de 84,78 × 36px abajo a la
              izquierda de una columna de 509: una píldora pequeña que se lee
              como acción secundaria, cuando es la ÚNICA acción de la pantalla
              y la que cierra seis bloques de formulario.

            Así que vuelve a ser lo que es en el móvil: una barra de ancho
            completo que cierra el formulario. «Completo» aquí son los 509px de
            `<Prose>`, no los 1136 del lienzo ni los 672 de antes —y con la
            altura de 36px que le toca en escritorio, no un tocho táctil de 44—.
            Es exactamente el CONTRATO §2 bis: la misma app, más ancha. Y en
            móvil no se mueve un píxel, porque ahí `sm:self-start` no llegaba a
            aplicar. */}
        <Button onClick={guardar} disabled={guardando || sinDias || faltaObjetivo}>
          {guardando ? "Guardando…" : "Guardar"}
        </Button>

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
