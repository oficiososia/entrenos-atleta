"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import {
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila,
  piezasDeFormulario,
  aLaVista,
} from "@/components/cuenta/lista-de-ajustes";
import { cn } from "@/lib/utils";
import { diasEnPalabras } from "@/components/calendario/labels";

import { guardarMiSemana } from "./actions";
import { DIAS, MATERIAL_CAMPO, MATERIAL_GIMNASIO, VASOS } from "./opciones";
import e from "./disponibilidad.module.css";

/**
 * «Disponibilidad» — lo que el atleta sabe y el motor de periodización necesita.
 *
 * El reto de esta pantalla no es tener los campos, es que no dé pereza. Tres
 * decisiones para eso:
 *
 *  · Lo que DECIDE el plan va primero y siempre visible; el material va después
 *    y solo aparece cuando aplica (el de gimnasio, únicamente si hace fuerza).
 *  · El material son opciones que se tocan, no listas de casillas con etiqueta:
 *    quince casillas verticales asustan, quince opciones se barren de un vistazo.
 *  · Cada grupo dice PARA QUÉ sirve, en una línea (su pie). Nadie rellena esto
 *    por gusto, pero sí cuando entiende que de ahí sale su plan.
 *
 * LA FORMA (23-dic-2026, base de iPhone): listas agrupadas del kit de Ajustes
 * (`components/cuenta/lista-de-ajustes.tsx`). Cada pregunta es un grupo con el
 * rótulo gris fuera, una tarjeta lisa y el «para qué» de pie. Dentro:
 *
 *  · Los días, siete opciones cuadradas en una fila (`.opciones[data-siete]`)
 *    con lo marcado en palabras debajo (la «X» de miércoles no se adivina).
 *  · Las horas y el peso, filas de 44 con la etiqueta a la izquierda, el campo
 *    sin caja a la derecha y la unidad detrás.
 *  · «Hago fuerza», una fila con el interruptor de iOS.
 *  · El material y el vaso, opciones en una fila de bloque.
 *
 * «Guardar» va al pie (el botón compartido, al ancho) y además en la barra de
 * arriba (`<GuardarEnLaBarra>`): con el teclado abierto el del pie queda tapado.
 * Por eso todo va dentro de un `<form>` con `id`. Con `noValidate`: quien dice
 * si un dato vale es la action, como siempre; sin él, el navegador pararía el
 * envío con su globo (un 7,25 con paso de 0,5) antes de llegar a ella.
 *
 * Hasta el 23-dic eran seis tarjetas de vidrio con icono, título y explicación
 * dentro, chips redondos y un campo con caja.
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

/** El `id` del `<form>`: lo necesita el «Guardar» de la barra de arriba. */
const ID_FORMULARIO = "disponibilidad";
const ID_ERROR = "disponibilidad-error";

/* ── Piezas ──────────────────────────────────────────────────────────────── */

/**
 * Los siete días en una fila: opciones cuadradas de radio de chip y 44 de alto
 * (`.opciones[data-siete]` del kit), que se reparten el ancho de la tarjeta.
 * Debajo, lo marcado en palabras, a la vista y para el lector.
 */
function SelectorDias({
  valor,
  onChange,
  etiqueta,
  describe,
}: {
  valor: number[];
  onChange: (dias: number[]) => void;
  etiqueta: string;
  /** El `id` de la línea que explica o corrige el grupo. */
  describe?: string;
}) {
  return (
    <>
      <div
        className={cn(piezasDeFormulario.opciones, e.dias)}
        data-siete=""
        role="group"
        aria-label={etiqueta}
        aria-describedby={describe}
      >
        {DIAS.map((dia) => (
          <button
            key={dia.n}
            type="button"
            aria-label={dia.largo}
            aria-pressed={valor.includes(dia.n)}
            className={piezasDeFormulario.opcion}
            onClick={() =>
              onChange(
                valor.includes(dia.n)
                  ? valor.filter((d) => d !== dia.n)
                  : [...valor, dia.n].sort((a, b) => a - b),
              )
            }
          >
            {dia.corto}
          </button>
        ))}
      </div>
      <p className={cn(piezasDeFormulario.ayuda, e.palabras)} aria-live="polite">
        {diasEnPalabras(valor)}
      </p>
    </>
  );
}

function OpcionesDeMaterial({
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
    <div className={piezasDeFormulario.opciones} role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.clave}
          type="button"
          aria-pressed={valor[o.clave] === true}
          className={piezasDeFormulario.opcion}
          onClick={() => onChange({ ...valor, [o.clave]: !valor[o.clave] })}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/**
 * Una fila con un número: la etiqueta a la izquierda (es el `<label>` del
 * campo), el campo sin caja a la derecha y la unidad detrás. `paraElLector`
 * completa la etiqueta para quien no ve el rótulo del grupo.
 */
function FilaDeNumero({
  id,
  etiqueta,
  paraElLector,
  valor,
  onChange,
  unidad,
  max = 40,
  step = 0.5,
  placeholder,
  noVale = false,
}: {
  id: string;
  etiqueta: string;
  paraElLector?: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  unidad: string;
  max?: number;
  step?: number;
  placeholder?: string;
  /** La action lo ha rechazado: se marca y se une a la línea del error. */
  noVale?: boolean;
}) {
  return (
    <div className={cn(k.fila, e.filaCampo)}>
      <label htmlFor={id} className={cn(piezasDeFila.texto, e.etiquetaCampo)}>
        <span className={piezasDeFila.titulo}>
          {etiqueta}
          {paraElLector ? <span className="sr-only">{paraElLector}</span> : null}
        </span>
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        min={0}
        max={max}
        step={step}
        placeholder={placeholder}
        value={valor ?? ""}
        onChange={(ev) => onChange(ev.target.value === "" ? null : Number(ev.target.value))}
        aria-invalid={noVale || undefined}
        aria-describedby={noVale ? `${id}-unidad ${ID_ERROR}` : `${id}-unidad`}
        className={cn(piezasDeFormulario.campo, e.numero)}
      />
      <span id={`${id}-unidad`} className={cn(piezasDeFormulario.unidad, e.unidadCampo)}>
        {unidad}
      </span>
    </div>
  );
}

/** Una fila de bloque: la pregunta arriba (si la lleva) y el control debajo. */
function Bloque({ pregunta, children }: { pregunta?: string; children: ReactNode }) {
  return (
    <div className={piezasDeFormulario.bloque}>
      {pregunta ? <p className={piezasDeFormulario.etiqueta}>{pregunta}</p> : null}
      {children}
    </div>
  );
}

/** ¿Está fuera de lo que admite la action? (los mismos topes que su esquema). */
function fuera(v: number | null, min: number, max: number) {
  return v !== null && (v < min || v > max);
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
  const noSePuede = sinDias || faltaObjetivo;

  /**
   * El campo culpable cuando la action dice que no. Ella contesta con una frase
   * y no con el campo, así que aquí se repiten sus topes solo para señalarlo
   * (`aria-invalid`); quien decide sigue siendo ella. Al tocar cualquier campo
   * el estado vuelve a «limpio» y la marca se va.
   */
  const conError = estado === "error";
  const cruzadas = minimo !== null && maximo !== null && minimo > maximo;
  const noVale = {
    objetivo: conError && fuera(objetivo, 0, 40),
    minimo: conError && (fuera(minimo, 0, 40) || cruzadas),
    maximo: conError && (fuera(maximo, 0, 40) || cruzadas),
    peso: conError && fuera(peso, 25, 250),
  };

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

  function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    // El Intro en un campo también envía: lo mismo que apaga el botón.
    if (guardando || noSePuede) return;
    guardar();
  }

  return (
    <form id={ID_FORMULARIO} onSubmit={alEnviar} noValidate className={e.formulario}>
      <GuardarEnLaBarra form={ID_FORMULARIO} guardando={guardando} desactivado={noSePuede} />

      <GruposDeAjustes>
        {grupoQueManda ? (
          <GrupoDeAjustes id="disponibilidad-del-grupo" titulo="Tus días y tus horas">
            <div className={k.fila}>
              <span className={piezasDeFila.texto}>
                <span className={piezasDeFila.titulo}>Los marca tu grupo</span>
                <span className={piezasDeFila.detalle}>{grupoQueManda}</span>
              </span>
              <Lock className={piezasDeFormulario.candado} aria-hidden />
            </div>
          </GrupoDeAjustes>
        ) : (
          <>
            <GrupoDeAjustes
              id="disponibilidad-dias"
              titulo="¿Qué días puedes entrenar?"
              pie="Cuántas sesiones caben y en qué día."
            >
              <Bloque>
                <SelectorDias
                  valor={dias}
                  onChange={tocar(setDias)}
                  etiqueta="Días disponibles"
                  describe={sinDias ? "disponibilidad-sin-dias" : undefined}
                />
                {sinDias && (
                  <p id="disponibilidad-sin-dias" className={e.aviso}>
                    Marca al menos un día.
                  </p>
                )}
              </Bloque>
            </GrupoDeAjustes>

            <GrupoDeAjustes
              id="disponibilidad-horas"
              titulo="¿Cuántas horas en una semana normal?"
              pie="De aquí sale el reparto entre nadar, bici y correr."
            >
              <FilaDeNumero
                id="horas-objetivo"
                etiqueta="Semana normal"
                paraElLector=": horas semanales objetivo"
                valor={objetivo}
                onChange={tocar(setObjetivo)}
                unidad="h"
                placeholder="0"
                noVale={noVale.objetivo}
              />
              <FilaDeNumero
                id="horas-minimo"
                etiqueta="Semana floja"
                valor={minimo}
                onChange={tocar(setMinimo)}
                unidad="h"
                placeholder="Opcional"
                noVale={noVale.minimo}
              />
              <FilaDeNumero
                id="horas-maximo"
                etiqueta="Semana más dura"
                valor={maximo}
                onChange={tocar(setMaximo)}
                unidad="h"
                placeholder="Opcional"
                noVale={noVale.maximo}
              />
            </GrupoDeAjustes>
          </>
        )}

        <GrupoDeAjustes id="disponibilidad-gimnasio" titulo="Gimnasio" pie="Sin marcarlo, tu plan no lleva fuerza.">
          <div className={k.fila}>
            <span className={piezasDeFila.texto}>
              <span className={piezasDeFila.titulo} id="disponibilidad-fuerza">
                Hago fuerza
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={gimnasio}
              aria-labelledby="disponibilidad-fuerza"
              onClick={() => tocar(setGimnasio)(!gimnasio)}
              className={e.interruptor}
            >
              <span className={e.carril} data-on={gimnasio} aria-hidden>
                <span className={e.boton} />
              </span>
            </button>
          </div>

          {/* El material solo aparece si hace fuerza: nueve opciones más para
              quien ha dicho que no va al gimnasio es puro relleno. */}
          {gimnasio && (
            <Bloque pregunta="¿Qué días vas?">
              <SelectorDias valor={diasGim} onChange={tocar(setDiasGim)} etiqueta="Días de gimnasio" />
            </Bloque>
          )}
          {gimnasio && (
            <Bloque pregunta="¿Qué material tienes?">
              <OpcionesDeMaterial
                opciones={MATERIAL_GIMNASIO}
                valor={material}
                onChange={tocar(setMaterial)}
                etiqueta="Material de gimnasio"
              />
            </Bloque>
          )}
        </GrupoDeAjustes>

        <GrupoDeAjustes id="disponibilidad-piscina" titulo="Piscina" pie="Para que el nado caiga en día de piscina.">
          <Bloque pregunta="¿Qué días tienes acceso?">
            <SelectorDias
              valor={diasPiscina}
              onChange={tocar(setDiasPiscina)}
              etiqueta="Días con piscina"
              describe="disponibilidad-piscina-ayuda"
            />
            <p id="disponibilidad-piscina-ayuda" className={piezasDeFormulario.ayuda}>
              Déjalo vacío si puedes cualquier día.
            </p>
          </Bloque>

          <Bloque pregunta="¿De cuánto es el vaso?">
            <div className={piezasDeFormulario.opciones} role="group" aria-label="Longitud del vaso">
              {VASOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={vaso === m}
                  className={piezasDeFormulario.opcion}
                  onClick={() => tocar(setVaso)(vaso === m ? null : m)}
                >
                  {m}&nbsp;m
                </button>
              ))}
            </div>
          </Bloque>
        </GrupoDeAjustes>

        <GrupoDeAjustes id="disponibilidad-material" titulo="Material" pie="Lo que tienes para bici y carrera.">
          <Bloque>
            <OpcionesDeMaterial
              opciones={MATERIAL_CAMPO}
              valor={material}
              onChange={tocar(setMaterial)}
              etiqueta="Material de bici y carrera"
            />
          </Bloque>
        </GrupoDeAjustes>

        <GrupoDeAjustes id="disponibilidad-peso" titulo="Tu peso" pie="Para pasar tu FTP a vatios por kilo.">
          <FilaDeNumero
            id="peso"
            etiqueta="Peso"
            paraElLector=" en kilos"
            valor={peso}
            onChange={tocar(setPeso)}
            unidad="kg"
            max={250}
            step={0.1}
            placeholder="Opcional"
            noVale={noVale.peso}
          />
        </GrupoDeAjustes>
      </GruposDeAjustes>

      {/* EL BOTÓN QUE CIERRA EL FORMULARIO: el principal compartido, a todo el
          ancho. Con cambios sin guardar se queda PEGADO abajo, sobre la barra
          de pestañas (plan de intuitividad, P5): antes había que bajar cinco
          tarjetas para encontrarlo. Es hijo directo del `<form>` y no va en
          la caja de `piezasDeFormulario.acciones`: un `sticky` solo recorre
          el alto de su padre, y dentro de esa caja no tendría recorrido. */}
      <div className={cn(e.guardar, cambiado && e.pegado)}>
        <Button
          type="submit"
          variant="oro"
          size="lg"
          loading={guardando}
          disabled={guardando || noSePuede}
          className="w-full"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </Button>
      </div>

      {/* El estado se dice, no se insinúa: un guardado que falla en silencio
          es peor que no guardar. El error entra como elemento nuevo
          (`role="alert"`) para que el lector lo cante en el acto. */}
      {estado === "error" && motivo ? (
        <p
          key="error"
          ref={aLaVista}
          id={ID_ERROR}
          role="alert"
          data-tono="error"
          className={cn(piezasDeFormulario.estado, e.estado)}
        >
          {motivo}
        </p>
      ) : (
        <p
          key="estado"
          role="status"
          data-tono={estado === "guardado" ? "hecho" : undefined}
          className={cn(piezasDeFormulario.estado, e.estado)}
        >
          {estado === "guardado"
            ? "Guardado. Tu entrenador lo verá al hacer tu próximo plan."
            : faltaObjetivo && !sinDias
              ? "Pon tus horas de una semana normal para poder guardar."
              : null}
        </p>
      )}
    </form>
  );
}
