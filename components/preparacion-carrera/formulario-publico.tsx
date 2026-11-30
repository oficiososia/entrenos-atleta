"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { CAMPO_TIEMPO, CAMPO_TRAMPA, respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import { correoValido } from "@/lib/preparacion-carrera/modelo";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";
import { cn } from "@/lib/utils";

import s from "./formulario-publico.module.css";
import { PreguntasDelInforme } from "./preguntas-del-informe";

export type EstadoDelFormularioPublico = { error: string } | null;

type Edad = "18_o_mas" | "14_a_17" | "menos_de_14";

/** Un bloque numerado del formulario: tres, de arriba abajo, sin pasos que esconden nada. */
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
 * EL FORMULARIO DE LA PÁGINA PÚBLICA, SIN CORREO (30-nov-2026;
 * docs/legal/preparar-carrera/TEXTOS.md §1 y CHECKLIST A-01..A-05, A-09,
 * E-01..E-03, F-02). Tres bloques numerados, todo a la vista:
 *   1. TU EDAD, en tramos y sin opción por defecto (E-01): con menos de 14 no
 *      se envía nada (E-02); con 14-17 desaparece «Avisos de Nexo» (E-03);
 *   2. TU CARRERA: las preguntas del plan (sin peso ni salud, A-01);
 *   3. PÍDELO: la casilla de las condiciones (obligatoria, sin marcar), la de
 *      la D-7 (marcada: es parte del servicio) y, APARTE y con su título,
 *      «Avisos de Nexo» (opcional, SIN marcar, solo 18+; el correo aparece al
 *      marcarla, A-03); la información básica, VISIBLE antes del botón (A-02);
 *      «Pedir mi informe» (A-05).
 * El CORREO solo se pide para «Avisos de Nexo». «Avísame por correo cuando
 * esté listo» solo existe con proveedor de correo (`conCorreo`;
 * VALIDACION-DATOS.md §12.2): hoy no se enseña. El campo trampa y la hora de
 * apertura, F-02. Los textos de las casillas llegan del servidor tal y como se
 * guardan.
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
}: {
  accion: (prev: EstadoDelFormularioPublico, datos: FormData) => Promise<EstadoDelFormularioPublico>;
  clave: string;
  /** La hora de apertura FIRMADA por el servidor (`anti-bots.ts`). */
  abiertoEn: string;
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
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const [edad, setEdad] = useState<Edad | null>(null);
  const [avisos, setAvisos] = useState(false);
  const [avisoCorreo, setAvisoCorreo] = useState(false);
  const [errores, setErrores] = useState<{ tiempo_objetivo?: string; marca?: string; productos?: string; edad?: string; condiciones?: string; email?: string }>({});
  const menor14 = edad === "menos_de_14";
  const adulto = edad === "18_o_mas";
  const pideCorreo = (adulto && avisos) || (conCorreo && avisoCorreo);

  return (
    <form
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
        if (!edad) otros.edad = "Dinos tu tramo de edad.";
        if (f.get("acepta_condiciones") !== "si") otros.condiciones = "Marca la casilla de las condiciones para pedir tu plan.";
        if (pideCorreo && !correoValido(String(f.get("email") ?? "").trim().toLowerCase())) otros.email = "Escribe un correo válido.";
        setErrores(otros);
        if (!leido.respuestas || Object.keys(otros).length > 0 || menor14) return;
        startTransition(() => enviar(f));
      }}
    >
      <input type="hidden" name="clave" value={clave} />
      <input type="hidden" name={CAMPO_TIEMPO} value={abiertoEn} />
      {/* El campo trampa: invisible para personas y fuera del tabulador; un bot lo rellena. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Tu web
          <input type="text" name={CAMPO_TRAMPA} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <Bloque n={1} id="pp-edad" titulo="¿Qué edad tienes?" ayuda="Solo el tramo. Desde los 14 años.">
        <fieldset className="grid gap-2">
          <legend className="sr-only">Tu tramo de edad</legend>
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
          {errores.edad ? <p className={s.error}>{errores.edad}</p> : null}
          {menor14 ? (
            <p role="status" className={s.aviso}>
              Con menos de 14 años no podemos preparar el informe desde aquí. Pídeselo a tu entrenador o habla con tu madre, padre o tutor.
            </p>
          ) : null}
        </fieldset>
      </Bloque>

      {!menor14 ? (
        <>
          <Bloque n={2} id="pp-carrera" titulo="Tu carrera" ayuda="Lo justo para afinar las cifras. Sin peso ni datos de salud.">
            <PreguntasDelInforme errores={errores} triatlon={triatlon} productos={productos} />
          </Bloque>

          <Bloque n={3} id="pp-pedir" titulo="Pídelo">
            <div className="grid gap-3">
              <label className={s.casilla}>
                <input type="checkbox" name="acepta_condiciones" value="si" className={s.check} aria-invalid={errores.condiciones ? true : undefined} />
                {/* El texto LITERAL que se guarda como prueba (A-06), sin retocar; el enlace va aparte. */}
                <span>
                  {textoCasillaInforme}{" "}
                  <Link href="/preparar/condiciones" className="underline underline-offset-4">
                    Leer las condiciones
                  </Link>
                </span>
              </label>
              {errores.condiciones ? <p className={s.error}>{errores.condiciones}</p> : null}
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
                {errores.email ? <p className={s.error}>{errores.email}</p> : null}
              </div>
            ) : null}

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
                  Preparar tu plan para la carrera que eliges; tu entrenador lo revisa antes de dártelo y lo ves en tu enlace personal. Si dejas marcada la casilla, lo actualizamos 7 días antes con la previsión del tiempo.
                  {conCorreo ? " Tu correo, solo si pides que te avisemos cuando esté listo." : ""} «Avisos de Nexo», solo si marcas su casilla.
                </dd>
                <dt>Por qué podemos</dt>
                <dd>Porque nos pides el plan (art. 6.1.b del RGPD). Avisos de Nexo: tu consentimiento (art. 6.1.a del RGPD y art. 21 de la LSSI), que puedes retirar cuando quieras.</dd>
                <dt>Quién más los trata</dt>
                <dd>
                  Nadie los recibe para sus propios fines. Los tratan por encargo del entrenador quienes mantienen la plataforma y sus proveedores (alojamiento, base de datos y la inteligencia artificial de Anthropic), algunos en EE. UU. con las garantías del RGPD (cláusulas contractuales tipo). <strong>La IA nunca recibe tu nombre ni tu correo.</strong>
                </dd>
                <dt>Perfil</dt>
                <dd>Las cifras se adaptan a tu objetivo y a tu nivel. No se toma ninguna decisión automática que te afecte.</dd>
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
              <Button type="submit" variant="oro" size="grande" disabled={enviando || !edad}>
                {enviando ? "Enviando…" : "Pedir mi informe"}
              </Button>
              <p className={s.nota}>Te damos al momento tu enlace personal: ahí verás cómo va y tu plan cuando tu entrenador lo apruebe. Sin correo y sin cuenta.</p>
              <p className={s.letraPequena}>
                Pauta orientativa general, basada en consensos científicos publicados. No es consejo médico, dietético ni sanitario y no sustituye a tu médico ni a un dietista-nutricionista.
              </p>
            </div>
          </Bloque>
        </>
      ) : null}
    </form>
  );
}
