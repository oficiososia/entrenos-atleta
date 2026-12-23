"use client";

/**
 * TEMPORAL — el formulario de «Mandar una mejora» (QUITAR-SUGERENCIAS.md):
 * Fallo / Idea, el texto (obligatorio, contador hasta 1000) y la pantalla,
 * que llega rellena si se viene de una (`desde`, p. ej. desde la pantalla de
 * error). Al enviar, «¡Gracias! Le llega al equipo» y se vacía para otra.
 * Valida el servidor (`app/(app)/ajustes/mejora/actions.ts`).
 *
 * Con la base de iPhone (23-dic-2026), como los demás formularios de Ajustes
 * (`components/cuenta/lista-de-ajustes.tsx`, `piezasDeFormulario`):
 *  · «Qué es»: el segmentado compartido, suelto bajo su rótulo.
 *  · una tarjeta con el texto en una fila de bloque (la etiqueta arriba, el
 *    área sin caja y, debajo, el error del campo y el contador) y «En qué
 *    pantalla» como fila con el desplegable a la derecha, sin caja.
 *  · «Enviar», el botón principal compartido a todo el ancho al pie, con la
 *    línea de lo que ha pasado (enviado o el error) debajo; y, para cuando el
 *    teclado lo tapa, el mismo envío arriba a la derecha de la barra.
 */
import { useActionState, useState } from "react";

import { mandarMejoraAction, type EstadoDeLaMejora } from "@/app/(app)/ajustes/mejora/actions";
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import { CLASE_ROTULO, GrupoDeAjustes, piezasDeFila as f, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { Button } from "@/components/ui/button";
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

const ID_FORM = "mejora-form";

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
    <form id={ID_FORM} action={accion}>
      <input type="hidden" name="tipo" value={tipo} />
      {desde ? <input type="hidden" name="desde" value={desde} /> : null}

      <section aria-labelledby="mejora-tipo" className="min-w-0">
        <h2 className={CLASE_ROTULO} id="mejora-tipo">
          Qué es
        </h2>
        <SelectorSegmentado opciones={TIPOS_DE_SUGERENCIA} valor={tipo} onCambio={setTipo} etiqueta="Qué es" />
      </section>

      <GrupoDeAjustes id="mejora-detalle">
        <div className={pf.bloque}>
          <label id="mejora-texto" htmlFor="mejora-texto-campo" className={pf.etiqueta}>
            {tipo === "fallo" ? "Qué ha pasado" : "Qué se te ocurre"}
          </label>
          <textarea
            id="mejora-texto-campo"
            name="texto"
            required
            maxLength={MAX_TEXTO}
            rows={5}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={tipo === "fallo" ? "Toqué… y pasó…" : "Estaría bien que…"}
            enterKeyHint="enter"
            aria-invalid={errorTexto ? true : undefined}
            aria-describedby={errorTexto ? "mejora-texto-error mejora-contador" : "mejora-contador"}
            className={pf.area}
          />
          <div className={v.bajoElArea}>
            {errorTexto ? (
              <span id="mejora-texto-error" role="alert" className={v.errorDeCampo}>
                {errorTexto}
              </span>
            ) : null}
            <span id="mejora-contador" aria-live="polite" className={v.contador} data-lleno={largo >= MAX_TEXTO ? "" : undefined}>
              {largo}/{MAX_TEXTO}
            </span>
          </div>
        </div>

        <div className={cn(k.fila, v.conSelector)}>
          <label id="mejora-pantalla" htmlFor="mejora-pantalla-campo" className={cn(f.titulo, "flex-none py-[11px] pr-3 whitespace-nowrap")}>
            En qué pantalla
          </label>
          <span className={v.cajaDeSelector}>
            <select id="mejora-pantalla-campo" name="pantalla" defaultValue={pantallaInicial ?? PANTALLA_GENERAL} className={v.selectorDeFila}>
              <option value={PANTALLA_GENERAL}>En general</option>
              {PANTALLAS.map((p) => (
                <option key={p.etiqueta} value={p.etiqueta}>
                  {p.etiqueta}
                </option>
              ))}
            </select>
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5" />
            </svg>
          </span>
        </div>
      </GrupoDeAjustes>

      <div className={pf.acciones}>
        <Button type="submit" variant="oro" size="lg" disabled={largo === 0 || pendiente} loading={pendiente}>
          {pendiente ? "Enviando…" : "Enviar"}
        </Button>
        {errorGeneral ? (
          <p role="alert" className={pf.estado} data-tono="error">
            {errorGeneral}
          </p>
        ) : estado?.ok ? (
          <p role="status" key={estado.enviadaEn} className={pf.estado} data-tono="hecho">
            ¡Gracias! Le llega al equipo.
          </p>
        ) : (
          <p className={pf.estado} />
        )}
      </div>

      <GuardarEnLaBarra form={ID_FORM} desactivado={largo === 0 || pendiente}>
        {pendiente ? "Enviando…" : "Enviar"}
      </GuardarEnLaBarra>
    </form>
  );
}
