"use client";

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
import { ENLACES_A_GOOGLE_MAPS } from "@/lib/consentimientos/textos";
import { cn } from "@/lib/utils";

import s from "./formulario-publico.module.css";
import { HotelDelFormularioPublico } from "./hotel-del-formulario-publico";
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
 *      ENTERA y a la vista antes del botón (A-02: no se pliega); «Pedir mi
 *      informe» (A-05).
 * Lo que se quitó de delante no se quitó: la edad pasa al final, con las
 * casillas (donde la pone TEXTOS §1.2), y lo opcional se pliega. El CORREO
 * solo se pide para «Avisos de Nexo». «Avísame por correo cuando esté listo»
 * solo existe con proveedor de correo (`conCorreo`; VALIDACION-DATOS.md §12.2).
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
  entregaAutomatica = false,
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
  hotel?: { buscar: (f: FormData) => Promise<CandidatosDelHotel>; planos: () => Promise<PlanoParaPintar[]>; referencia: PuntoDeReferencia | null } | null;
  /** Las condiciones con la dirección del entrenador (`?de=`), para que nombren a ESTE entrenador. */
  condicionesHref?: string;
  /**
   * (52) Su «Generar y entregar al recibir» está encendido: la primera capa dice
   * que el plan puede llegar SIN que él lo revise, y el campo oculto lo apunta
   * para que la casilla se guarde con la versión de esa primera capa.
   */
  entregaAutomatica?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const [edad, setEdad] = useState<Edad | null>(null);
  const [avisos, setAvisos] = useState(false);
  const [avisoCorreo, setAvisoCorreo] = useState(false);
  const [errores, setErrores] = useState<{ tiempo_objetivo?: string; marca?: string; productos?: string; edad?: string; condiciones?: string; email?: string }>({});
  const formulario = useRef<HTMLFormElement>(null);
  const menor14 = edad === "menos_de_14";
  const adulto = edad === "18_o_mas";
  const pideCorreo = (adulto && avisos) || (conCorreo && avisoCorreo);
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
      <input type="hidden" name={CAMPO_ENTREGA_AUTOMATICA} value={entregaAutomatica ? "si" : "no"} />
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
                  <Link href={condicionesHref} className="underline underline-offset-4">
                    Leer las condiciones
                  </Link>
                </span>
              </label>
              {errores.condiciones ? <ErrorDelCampo>{errores.condiciones}</ErrorDelCampo> : null}
              <label className={s.casilla}>
                <input type="checkbox" name="actualizar_d7" value="si" defaultChecked className={s.check} />
                <span>Actualiza mi plan 7 días antes de la carrera, con la previsión del tiempo (lo verás en mi enlace personal).</span>
              </label>
              {conCorreo ? (
                <label className={s.casilla}>
                  <input type="checkbox" name="aviso_correo" value="si" className={s.check} checked={avisoCorreo} onChange={(e) => setAvisoCorreo(e.target.checked)} />
                  <span>Avísame por correo cuando esté listo. Uso mi correo solo para ese aviso, y se borra con mi petición.</span>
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

            {/* La primera capa (TEXTOS §1.1), ENTERA y sin plegar antes del botón (CHECKLIST A-02). */}
            <section aria-labelledby="pp-proteccion" className={s.proteccion}>
              <h3 id="pp-proteccion" className={s.tituloProteccion}>
                Información básica sobre protección de datos
              </h3>
              {borrador ? <p className="font-semibold text-[color:var(--color-warning-text)]">Texto en borrador.</p> : null}
              <dl className={s.datos}>
                <dt>Responsable</dt>
                <dd>
                  {responsable}, entrenador. Contacto: {contacto}.
                </dd>
                <dt>Para qué</dt>
                <dd>
                  {entregaAutomatica ? (
                    <>
                      Preparar tu plan para la carrera que eliges y dártelo en tu enlace personal. <strong>Ahora mismo {responsable} tiene activada la entrega automática</strong>: si tienes 18 años o más, el plan se prepara solo (las cifras con reglas y parte del texto con inteligencia artificial, con las comprobaciones de siempre) y te llega en unos minutos <strong>sin que él lo haya revisado</strong>; puede revisarlo después y mandarte otra versión. Con menos de 18, lo revisa antes de dártelo.
                    </>
                  ) : (
                    "Preparar tu plan para la carrera que eliges; tu entrenador lo revisa antes de dártelo y lo ves en tu enlace personal."
                  )}{" "}
                  Si dejas marcada la casilla, lo actualizamos 7 días antes con la previsión del tiempo.
                  {conHotel ? " Si nos dices dónde duermes la noche antes, guardamos solo un punto aproximado (unos 100 m), nunca la dirección, para medir los trayectos a pie y ver qué tiendas tienes cerca." : ""}
                  {conCorreo ? " Tu correo, solo si pides que te avisemos cuando esté listo." : ""} «Avisos de Nexo», solo si marcas su casilla.
                </dd>
                <dt>Por qué podemos</dt>
                <dd>Porque nos pides el plan (art. 6.1.b del RGPD). Avisos de Nexo: tu consentimiento (art. 6.1.a del RGPD y art. 21 de la LSSI), que puedes retirar cuando quieras.</dd>
                <dt>Quién más los trata</dt>
                <dd>
                  {conHotel
                    ? "Nadie los recibe para sus propios fines, salvo el nombre o la dirección de tu alojamiento si lo escribes: ese texto, sin nada tuyo, se busca en OpenStreetMap (Nominatim, de la Fundación OpenStreetMap, en el Reino Unido, con decisión de adecuación de la UE), que lo trata con su propia política; nosotros no lo guardamos. "
                    : "Nadie los recibe para sus propios fines. "}
                  Los tratan por encargo del entrenador quienes mantienen la plataforma y sus proveedores (alojamiento, base de datos y la inteligencia artificial de Anthropic), algunos en EE. UU. con las garantías del RGPD (cláusulas contractuales tipo). <strong>{conHotel ? "La IA nunca recibe tu nombre, tu correo ni dónde te alojas." : "La IA nunca recibe tu nombre ni tu correo."}</strong> {ENLACES_A_GOOGLE_MAPS}
                </dd>
                <dt>Perfil</dt>
                <dd>
                  Las cifras se adaptan a tu objetivo y a tu nivel. No se toma ninguna decisión automática que te afecte
                  {entregaAutomatica ? ": que el plan llegue sin revisar no cambia eso, es una pauta que sigues o no." : "."}
                </dd>
                <dt>Cuánto tiempo</dt>
                <dd>Hasta 30 días después de tu carrera, y nunca más de 12 meses. Avisos de Nexo: 12 meses o hasta que lo retires.</dd>
                <dt>Tus derechos</dt>
                <dd>
                  Desde tu enlace personal: ver y descargar tus datos, borrarlos y retirar Avisos de Nexo. Para corregir, oponerte o limitar, escribe a {contacto}. Puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).
                </dd>
                <dt>Más información</dt>
                <dd>
                  <Link href="/privacidad#preparar-carrera" className="underline underline-offset-4">
                    Política de privacidad › Preparar la carrera
                  </Link>
                </dd>
              </dl>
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
              <p className={s.nota}>Al momento tienes tu enlace personal: ahí ves cómo va y tu plan en cuanto lo apruebe. Sin correo y sin cuenta.</p>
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
