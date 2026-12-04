"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { CAMPO_ENTREGA_AUTOMATICA, CAMPO_TIEMPO, CAMPO_TRAMPA, respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import type { PuntoDeReferencia } from "@/lib/preparacion-carrera/hotel/candidatos";
import type { CandidatosDelHotel } from "@/lib/preparacion-carrera/hotel/geocodificar";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import { correoValido } from "@/lib/preparacion-carrera/modelo";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";
import { ANTES_DEL_ENLACE_COMPLETO, ENLACE_INFORMACION_COMPLETA, informacionBasicaDelFormulario, TEXTO_AVISO_POR_CORREO, TITULO_INFORMACION_BASICA } from "@/lib/consentimientos/textos";
import { cn } from "@/lib/utils";

import s from "./formulario-publico.module.css";
import { HotelDelFormularioPublico } from "./hotel-del-formulario-publico";
import { FilasDeInformacion } from "./informacion-de-tus-datos";
import { Plegable, PreguntasDelInforme } from "./preguntas-del-informe";

export type EstadoDelFormularioPublico = { error: string } | null;

type Edad = "18_o_mas" | "14_a_17" | "menos_de_14";

/** Un bloque numerado del formulario: dos, de arriba abajo. */
function Bloque({ n, titulo, ayuda, children, id }: { n: number; titulo: string; ayuda?: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className={s.bloque}>
      <header className={s.cabeceraDelBloque}>
        <span className={s.numero} aria-hidden="true">
          {n}
        </span>
        <div>
          <h2 id={id} className={s.tituloDelBloque}>
            {titulo}
          </h2>
          {ayuda ? <p className={s.ayuda}>{ayuda}</p> : null}
        </div>
      </header>
      {children}
    </section>
  );
}

/**
 * Un enlace que se abre en OTRA pestaña (las condiciones y la información completa):
 * si fuera en esta, volver dejaba el formulario vacío. Lo dice el icono y, a quien no
 * lo ve, el texto oculto.
 */
function EnOtraPestana({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} target="_blank" rel="noopener" className={cn("underline underline-offset-4", className)}>
      {children}
      <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </Link>
  );
}

/** Un error de un campo; `data-error` es por donde la pantalla va al primero. */
function ErrorDelCampo({ children }: { children: ReactNode }) {
  return (
    <p className={s.error} data-error>
      {children}
    </p>
  );
}

/**
 * EL FORMULARIO DE LA PÁGINA PÚBLICA, SIN CORREO Y LIGERO (1-dic-2026;
 * PROPUESTA-MEJORAS-2026-11-30 F2/F3; docs/legal/preparar-carrera/TEXTOS.md §1
 * y CHECKLIST A-01..A-05, A-09, E-01..E-03, F-02). En la voz del entrenador
 * («Cuéntame…»), DOS bloques numerados (antes, tres):
 *   1. CUÉNTAME TU CARRERA: tres preguntas de un toque y el tiempo objetivo; la
 *      marca, lo que va a tomar y (si está encendido) dónde duerme, PLEGADOS y
 *      opcionales (`PreguntasDelInforme ligero`). Sin peso ni salud (A-01);
 *   2. PÍDEMELO, en el orden de TEXTOS §1.2: la EDAD en tramos, sin opción por
 *      defecto (E-01; con menos de 14 no se envía nada, E-02; con 14-17
 *      desaparece «Avisos de Nexo», E-03), la casilla de las condiciones
 *      (obligatoria, sin marcar), la de la D-7 (marcada: es parte del servicio)
 *      y, APARTE y con su título, «Avisos de Nexo» (opcional, SIN marcar, solo
 *      18+; el correo aparece al marcarla, A-03); la información básica
 *      CORTA y a la vista antes del botón (A-02: no se pliega; 3-dic), con la
 *      completa en su página, en otra pestaña; «Pedir mi informe» (A-05).
 * Lo que se quitó de delante no se quitó: la edad pasa al final, con las
 * casillas (donde la pone TEXTOS §1.2), y lo opcional se pliega. El CORREO
 * solo se pide para «Avisos de Nexo». «Avísame por correo cuando esté listo»
 * solo existe con proveedor de correo (`conCorreo`; VALIDACION-DATOS.md §12.2)
 * y con 18 o más (55: lleva su enlace dentro; §16).
 * El campo trampa y la hora de apertura, F-02. Los textos de las casillas y de
 * la información básica llegan tal y como se guardan y validan: la voz en
 * primera persona es la de lo que los rodea. Con un error, la pantalla va al
 * primero.
 */
export function FormularioPublico({
  accion,
  clave,
  abiertoEn,
  responsable,
  contacto,
  textoCasillaInforme,
  textoCasillaComercial,
  triatlon,
  borrador,
  productos,
  conCorreo,
  hotel = null,
  condicionesHref = "/preparar/condiciones",
  privacidadHref,
  entregaAutomatica = false,
  conRetraso = false,
}: {
  accion: (prev: EstadoDelFormularioPublico, datos: FormData) => Promise<EstadoDelFormularioPublico>;
  clave: string;
  /** La hora de apertura FIRMADA por el servidor (`anti-bots.ts`). */
  abiertoEn: string;
  /** El entrenador de esta dirección, de los datos (la base), nunca una constante. */
  responsable: string;
  contacto: string;
  textoCasillaInforme: string;
  textoCasillaComercial: string;
  triatlon: boolean;
  borrador: boolean;
  /** El catálogo de productos (NUTRICION-TOMAS §12 P11). */
  productos: readonly ProductoDeNutricion[] | null;
  /** ¿Hay proveedor de correo? Solo entonces existe «Avísame por correo cuando esté listo». */
  conCorreo: boolean;
  /**
   * «Mi hotel» (`HOTEL_EN_EL_FORMULARIO_PUBLICO`; encendido el 1-dic, VALIDACION-DATOS §13),
   * INTERACTIVO: «Buscar» y el mapita (`HotelDelFormularioPublico`). Con él, la primera capa lo nombra.
   */
  hotel?: { buscar: (f: FormData) => Promise<CandidatosDelHotel>; planos: (f: FormData) => Promise<PlanoParaPintar[]>; referencia: PuntoDeReferencia | null } | null;
  /** Las condiciones con la dirección del entrenador (`?de=`), para que nombren a ESTE entrenador. */
  condicionesHref?: string;
  /**
   * La información COMPLETA de protección de datos de este formulario (su página:
   * `/preparar/<entrenador>/privacidad`, o la de la muestra), que la capa corta enlaza.
   */
  privacidadHref: string;
  /**
   * (52) Su «Generar y entregar al recibir» está encendido: la primera capa dice
   * que el plan puede llegar SIN que él lo revise, y el campo oculto lo apunta
   * para que la casilla se guarde con la versión de esa primera capa.
   */
  entregaAutomatica?: boolean;
  /** (55) …con retraso: la capa dice «a la hora que te decimos» y el campo oculto lo apunta («retraso»). */
  conRetraso?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const [edad, setEdad] = useState<Edad | null>(null);
  const [avisos, setAvisos] = useState(false);
  const [avisoCorreo, setAvisoCorreo] = useState(false);
  const [errores, setErrores] = useState<{ tiempo_objetivo?: string; marca?: string; productos?: string; edad?: string; condiciones?: string; email?: string }>({});
  const formulario = useRef<HTMLFormElement>(null);
  const menor14 = edad === "menos_de_14";
  const adulto = edad === "18_o_mas";
  // (55) «Avísame cuando esté listo» lleva su enlace: solo 18+ (VALIDACION-DATOS §16).
  const pideCorreo = adulto && (avisos || (conCorreo && avisoCorreo));
  const conHotel = !!hotel;

  return (
    <form
      ref={formulario}
      noValidate
      className={s.formulario}
      onSubmit={(e) => {
        // Se envía a mano (no con `action`): con `action`, React VACÍA el
        // formulario al volver, y un error («demasiadas», el correo…) le hacía
        // escribirlo todo otra vez.
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const leido = respuestasDelFormulario(f);
        const otros: typeof errores = { ...leido.errores };
        if (!edad) otros.edad = "Dime tu tramo de edad.";
        if (f.get("acepta_condiciones") !== "si") otros.condiciones = "Marca la casilla de las condiciones para pedir tu plan.";
        if (pideCorreo && !correoValido(String(f.get("email") ?? "").trim().toLowerCase())) otros.email = "Escribe un correo válido.";
        setErrores(otros);
        if (Object.keys(otros).length > 0) {
          // Al primer error: en el móvil el formulario es largo y el error quedaba fuera de la pantalla.
          requestAnimationFrame(() => formulario.current?.querySelector("[data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
        }
        if (!leido.respuestas || Object.keys(otros).length > 0 || menor14) return;
        startTransition(() => enviar(f));
      }}
    >
      <input type="hidden" name="clave" value={clave} />
      <input type="hidden" name={CAMPO_ENTREGA_AUTOMATICA} value={entregaAutomatica ? (conRetraso ? "retraso" : "si") : "no"} />
      <input type="hidden" name={CAMPO_TIEMPO} value={abiertoEn} />
      {/* El campo trampa: invisible para personas y fuera del tabulador; un bot lo rellena. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Tu web
          <input type="text" name={CAMPO_TRAMPA} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <Bloque n={1} id="pp-carrera" titulo="Cuéntame tu carrera" ayuda="Tres toques y listo; lo demás es opcional. Sin peso ni datos de salud.">
        <PreguntasDelInforme
          errores={errores}
          triatlon={triatlon}
          productos={productos}
          ligero
          despues={
            hotel ? (
              <Plegable titulo="Dónde duermes la noche antes" resumen="Mido el camino a la salida, andando y trotando, y qué supermercados tienes cerca.">
                <HotelDelFormularioPublico clave={clave} buscar={hotel.buscar} planos={hotel.planos} referencia={hotel.referencia} />
              </Plegable>
            ) : null
          }
        />
      </Bloque>

      <Bloque n={2} id="pp-pedir" titulo="Pídemelo">
        <fieldset className="grid gap-2">
          <legend className={cn(etiquetaClassName, "mb-1")}>¿Qué edad tienes?</legend>
          <p className={cn(s.ayuda, "-mt-1")}>Solo el tramo. Desde los 14 años.</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["18_o_mas", "18 años o más"],
                ["14_a_17", "Entre 14 y 17"],
                ["menos_de_14", "Menos de 14"],
              ] as const
            ).map(([v, t]) => (
              <label key={v} className={casillaClassName(edad === v)}>
                <input type="radio" name="tramo_edad" value={v} className="sr-only" checked={edad === v} onChange={() => setEdad(v)} />
                {t}
              </label>
            ))}
          </div>
          {errores.edad ? <ErrorDelCampo>{errores.edad}</ErrorDelCampo> : null}
          {menor14 ? (
            <p role="status" className={s.aviso}>
              Con menos de 14 años no podemos preparar el informe desde aquí. Pídeselo a tu entrenador o habla con tu madre, padre o tutor.
            </p>
          ) : null}
        </fieldset>

        {!menor14 ? (
          <>
            <div className="grid gap-3">
              <label className={s.casilla}>
                <input type="checkbox" name="acepta_condiciones" value="si" className={s.check} aria-invalid={errores.condiciones ? true : undefined} />
                {/* El texto LITERAL que se guarda como prueba (A-06), sin retocar; el enlace va aparte. */}
                <span>
                  {textoCasillaInforme}{" "}
                  <EnOtraPestana href={condicionesHref}>Leer las condiciones</EnOtraPestana>
                </span>
              </label>
              {errores.condiciones ? <ErrorDelCampo>{errores.condiciones}</ErrorDelCampo> : null}
              <label className={s.casilla}>
                <input type="checkbox" name="actualizar_d7" value="si" defaultChecked className={s.check} />
                <span>Actualiza mi plan 7 días antes de la carrera, con la previsión del tiempo (lo verás en mi enlace personal).</span>
              </label>
              {conCorreo && adulto ? (
                <label className={s.casilla}>
                  <input type="checkbox" name="aviso_correo" value="si" className={s.check} checked={avisoCorreo} onChange={(e) => setAvisoCorreo(e.target.checked)} />
                  <span>{TEXTO_AVISO_POR_CORREO}</span>
                </label>
              ) : null}
            </div>

            {adulto ? (
              <section aria-labelledby="pp-nexo" className={s.aparte}>
                <h3 id="pp-nexo" className={s.tituloAparte}>
                  Avisos de Nexo <span className={s.opcional}>(opcional)</span>
                </h3>
                <label className={s.casilla}>
                  <input type="checkbox" name="acepta_comerciales" value="si" className={s.check} checked={avisos} onChange={(e) => setAvisos(e.target.checked)} />
                  <span>{textoCasillaComercial}</span>
                </label>
              </section>
            ) : null}

            {pideCorreo ? (
              <div className="grid gap-1.5">
                <label htmlFor="pp-email" className={etiquetaClassName}>
                  Tu correo
                </label>
                <input id="pp-email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} className={inputClassName} aria-invalid={errores.email ? true : undefined} />
                {errores.email ? <ErrorDelCampo>{errores.email}</ErrorDelCampo> : null}
              </div>
            ) : null}

            {/* La primera capa (TEXTOS §1.1), CORTA y sin plegar antes del botón, con el enlace a la
                completa en OTRA pestaña: el formulario no pierde nada (CHECKLIST A-02, 3-dic). */}
            <section aria-labelledby="pp-proteccion" className={s.proteccion}>
              <h3 id="pp-proteccion" className={s.tituloProteccion}>
                {TITULO_INFORMACION_BASICA}
              </h3>
              {borrador ? <p className="font-semibold text-[color:var(--color-warning-text)]">Texto en borrador.</p> : null}
              <FilasDeInformacion filas={informacionBasicaDelFormulario({ responsable, contacto, conHotel, conCorreo, entregaAutomatica, conRetraso })} forma="breve" />
              <p className="m-0">
                {ANTES_DEL_ENLACE_COMPLETO}{" "}
                <EnOtraPestana href={privacidadHref} className="font-semibold">
                  {ENLACE_INFORMACION_COMPLETA}
                </EnOtraPestana>
              </p>
            </section>

            {estado?.error ? (
              <p role="alert" className={cn(s.error, "font-semibold")}>
                {estado.error}
              </p>
            ) : null}
            <div className="grid gap-2">
              <Button type="submit" variant="oro" size="grande" disabled={enviando}>
                {enviando ? "Enviando…" : "Pedir mi informe"}
              </Button>
              <p className={s.nota}>Al enviarlo pasas a tu página personal (tu enlace): ahí ves cómo va y, cuando esté listo, tu plan. Sin correo y sin cuenta.</p>
              <p className={s.letraPequena}>
                Pauta orientativa general, basada en consensos científicos publicados. No es consejo médico, dietético ni sanitario y no sustituye a tu médico ni a un dietista-nutricionista.
              </p>
            </div>
          </>
        ) : null}
      </Bloque>
    </form>
  );
}
