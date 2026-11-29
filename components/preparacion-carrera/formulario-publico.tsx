"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { CAMPO_TIEMPO, CAMPO_TRAMPA, respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import { correoValido } from "@/lib/preparacion-carrera/modelo";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";
import { cn } from "@/lib/utils";

import { PreguntasDelInforme } from "./preguntas-del-informe";

export type EstadoDelFormularioPublico = { error: string } | null;

/**
 * EL FORMULARIO DE LA PÁGINA PÚBLICA (docs/legal/preparar-carrera/TEXTOS.md
 * §1 y CHECKLIST A-01..A-05, E-01..E-03, F-02), en este orden:
 *   · la información básica de protección de datos, VISIBLE antes del botón
 *     (no plegada, A-02);
 *   · el correo y la EDAD en tramos, obligatoria y sin opción por defecto
 *     (E-01): con menos de 14 no se envía nada (E-02); con 14-17 desaparece
 *     la casilla comercial (E-03);
 *   · las preguntas del informe (sin peso ni salud, A-01);
 *   · la casilla 1 (condiciones, obligatoria, sin marcar), la de la D-7
 *     (marcada: es parte del servicio) y, aparte y con su título, la 2
 *     (comercial, opcional, SIN marcar y con el mismo peso visual, A-03);
 *   · «Pedir mi informe» (nada que mezcle informe y suscripción, A-05) y lo
 *     que pasa después;
 *   · el campo trampa y la hora de apertura (F-02).
 * Los textos de las casillas llegan del servidor tal y como se guardan.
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
  /** El catálogo de productos (NUTRICION-TOMAS §12 P11: construido también aquí; la página sigue apagada). */
  productos: readonly ProductoDeNutricion[] | null;
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const [edad, setEdad] = useState<"18_o_mas" | "14_a_17" | "menos_de_14" | null>(null);
  const [errores, setErrores] = useState<{ tiempo_objetivo?: string; marca?: string; productos?: string; edad?: string; condiciones?: string; email?: string }>({});
  const menor14 = edad === "menos_de_14";

  return (
    <form
      action={enviar}
      noValidate
      className="grid gap-6"
      onSubmit={(e) => {
        const f = new FormData(e.currentTarget);
        const leido = respuestasDelFormulario(f);
        const otros: typeof errores = { ...leido.errores };
        if (!edad) otros.edad = "Dinos tu tramo de edad.";
        if (f.get("acepta_condiciones") !== "si") otros.condiciones = "Marca la casilla para pedir el informe.";
        if (!correoValido(String(f.get("email") ?? ""))) otros.email = "Escribe un correo válido.";
        setErrores(otros);
        if (!leido.respuestas || Object.keys(otros).length > 0 || menor14) e.preventDefault();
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

      <section aria-labelledby="pp-proteccion" className="grid gap-2">
        <h2 id="pp-proteccion" className="text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
          Información básica sobre protección de datos
        </h2>
        {borrador ? <p className="text-[length:var(--fs-3)] font-semibold text-[color:var(--color-warning-text)]">Texto en borrador, pendiente de revisión legal.</p> : null}
        <dl className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(96px,max-content)_minmax(0,1fr)] sm:gap-y-1.5 [&>dd]:mb-1.5 sm:[&>dd]:mb-0 text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg)]">
          <dt className="font-bold">Responsable</dt>
          <dd>
            {responsable}, entrenador. Contacto: {contacto}.
          </dd>
          <dt className="font-bold">Para qué</dt>
          <dd>
            Preparar tu informe para la carrera que eliges, enviártelo y actualizarlo 7 días antes con la previsión del tiempo. Si marcas la casilla de correos comerciales, también enviarte información de los servicios de {responsable}.
          </dd>
          <dt className="font-bold">Por qué podemos</dt>
          <dd>Porque nos pides el informe (art. 6.1.b del RGPD). Los correos comerciales, solo con tu consentimiento (art. 6.1.a del RGPD y art. 21 de la LSSI), que puedes retirar cuando quieras.</dd>
          <dt className="font-bold">Quién más los trata</dt>
          <dd>
            Nadie los recibe para sus propios fines. Los tratan por encargo del entrenador quienes mantienen la plataforma y sus proveedores (alojamiento, base de datos, correo y la inteligencia artificial de Anthropic), algunos en EE. UU. con las garantías del RGPD. <strong>La IA no recibe tu nombre ni tu correo.</strong>
          </dd>
          <dt className="font-bold">Perfil</dt>
          <dd>Las cifras se adaptan a tu objetivo y a tu nivel. No se toma ninguna decisión automática que te afecte.</dd>
          <dt className="font-bold">Cuánto tiempo</dt>
          <dd>Hasta 30 días después de tu carrera, y nunca más de 12 meses. Si no confirmas tu correo, 72 horas. Correos comerciales: 12 meses o hasta que te des de baja.</dd>
          <dt className="font-bold">Tus derechos</dt>
          <dd>
            Ver, corregir, borrar, oponerte, limitar o llevarte tus datos, y retirar tu consentimiento, con el enlace que va en cada correo o escribiendo a {contacto}. Puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).
          </dd>
          <dt className="font-bold">Más información</dt>
          <dd>
            <Link href="/privacidad#preparar-carrera" className="underline underline-offset-4">
              Política de privacidad › Preparar la carrera
            </Link>
          </dd>
        </dl>
      </section>

      <div className="grid gap-1.5">
        <label htmlFor="pp-email" className={etiquetaClassName}>
          Tu correo
        </label>
        <input id="pp-email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} className={inputClassName} aria-invalid={errores.email ? true : undefined} />
        {errores.email ? <p className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{errores.email}</p> : null}
      </div>

      <fieldset className="grid gap-2">
        <legend className={cn(etiquetaClassName, "mb-1")}>¿Qué edad tienes?</legend>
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
        {errores.edad ? <p className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{errores.edad}</p> : null}
        {menor14 ? (
          <p role="status" className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">
            Con menos de 14 años no podemos preparar el informe desde aquí. Pídeselo a tu entrenador o habla con tu madre, padre o tutor.
          </p>
        ) : null}
      </fieldset>

      {!menor14 ? (
        <>
          <PreguntasDelInforme errores={errores} triatlon={triatlon} productos={productos} />

          <div className="grid gap-3">
            <label className="flex items-start gap-3 text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg)]">
              <input type="checkbox" name="acepta_condiciones" value="si" className="mt-0.5 size-5 shrink-0 accent-[color:var(--color-brand-solid)]" aria-invalid={errores.condiciones ? true : undefined} />
              {/* El texto LITERAL que se guarda como prueba (A-06), sin retocar; el enlace va aparte. */}
              <span>
                {textoCasillaInforme}{" "}
                <Link href="/preparar/condiciones" className="underline underline-offset-4">
                  Leer las condiciones
                </Link>
              </span>
            </label>
            {errores.condiciones ? <p className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{errores.condiciones}</p> : null}
            <label className="flex items-start gap-3 text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg)]">
              <input type="checkbox" name="actualizar_d7" value="si" defaultChecked className="mt-0.5 size-5 shrink-0 accent-[color:var(--color-brand-solid)]" />
              <span>Mándame el informe actualizado 7 días antes de la carrera, con la previsión del tiempo.</span>
            </label>
          </div>

          {edad === "18_o_mas" ? (
            <section aria-labelledby="pp-comercial" className="grid gap-2 border-t border-[color:var(--color-border-subtle)] pt-5">
              <h2 id="pp-comercial" className="text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
                ¿Quieres saber de {responsable}? <span className="font-semibold text-[color:var(--color-fg-muted)]">(opcional)</span>
              </h2>
              <label className="flex items-start gap-3 text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg)]">
                <input type="checkbox" name="acepta_comerciales" value="si" className="mt-0.5 size-5 shrink-0 accent-[color:var(--color-brand-solid)]" />
                <span>{textoCasillaComercial}</span>
              </label>
              <p className="text-[length:var(--fs-4)] italic text-[color:var(--color-fg-muted)]">Tu informe te llega igual marques o no esta casilla.</p>
            </section>
          ) : null}

          {estado?.error ? (
            <p role="alert" className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-danger-text)]">
              {estado.error}
            </p>
          ) : null}
          <div className="grid gap-2">
            <Button type="submit" variant="oro" size="grande" disabled={enviando || !edad}>
              {enviando ? "Enviando…" : "Pedir mi informe"}
            </Button>
            <p className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">
              Te enviaremos un correo para confirmar tu dirección. Hasta que lo confirmes no preparamos nada, y si no lo confirmas en 72 horas borramos lo que has escrito.
            </p>
            <p className="text-[length:var(--fs-3)] leading-snug text-[color:var(--color-fg-muted)]">
              Pauta orientativa general, basada en consensos científicos publicados. No es consejo médico, dietético ni sanitario y no sustituye a tu médico ni a un dietista-nutricionista.
            </p>
          </div>
        </>
      ) : null}
    </form>
  );
}
