"use client";

/**
 * El formulario de «Borrar mi cuenta»: escribe BORRAR y el botón se enciende.
 * La action vuelve a comprobarlo (`app/(app)/ajustes/borrar-cuenta/actions.ts`).
 *
 * Con la base de iPhone (23-dic-2026): el campo es una fila de su grupo (la
 * etiqueta a la izquierda y el campo sin caja a la derecha) y el botón, el
 * compartido en peligro, va al pie a todo el ancho con la línea de lo que ha
 * pasado debajo. En el móvil, con el teclado abierto, el mismo envío está
 * arriba a la derecha («Borrar», en el token de peligro), apagado hasta que
 * se escribe la palabra. La confirmación fuerte es la de siempre.
 */
import { LIMITE_CONFIRMACION } from "@/lib/athlete/limites";
import { useActionState, useState } from "react";

import { borrarMiCuentaAction, type EstadoDelBorrado } from "@/app/(app)/ajustes/borrar-cuenta/actions";
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import { GrupoDeAjustes, piezasDeFila as f, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { Button } from "@/components/ui/button";
import { PALABRA_DE_CONFIRMACION, confirmacionValida } from "@/lib/rgpd/borrar-mi-cuenta";

const ID_FORM = "borrar-cuenta";

/*
 * Apagado, el botón de peligro compartido deja un contorno rojo fino con el
 * texto al 70 % sobre blanco (4,2:1). Aquí se queda en el tinte de peligro con
 * su tinta entera (AA en claro y en oscuro): se sigue leyendo que es lo que
 * borra, y no parece encendido.
 */
const APAGADO_LEGIBLE =
  "[&:disabled:not([aria-busy=true])]:border-transparent [&:disabled:not([aria-busy=true])]:bg-[color:color-mix(in_srgb,var(--color-danger-text)_10%,var(--color-surface))] [&:disabled:not([aria-busy=true])]:text-[color:var(--color-danger-text)]";

export function BorrarCuenta() {
  const [estado, accion, pendiente] = useActionState<EstadoDelBorrado, FormData>(borrarMiCuentaAction, null);
  const [texto, setTexto] = useState("");
  const listo = confirmacionValida(texto);
  const error = estado?.error;

  return (
    <form id={ID_FORM} action={accion}>
      <GrupoDeAjustes
        id="borrar-confirmar"
        titulo="Confirmación"
        pie="En mayúsculas. Hasta que no la escribas, el botón no se enciende."
      >
        <div className={k.fila}>
          <label id="borrar-confirmacion" htmlFor="borrar-confirmacion-campo" className={f.titulo}>
            Escribe {PALABRA_DE_CONFIRMACION}
          </label>
          <input
            id="borrar-confirmacion-campo"
            name="confirmacion"
            type="text"
            value={texto}
            maxLength={LIMITE_CONFIRMACION}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={PALABRA_DE_CONFIRMACION}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "borrar-confirmacion-error" : undefined}
            className={pf.campo}
          />
        </div>
      </GrupoDeAjustes>

      {/* La acción de más riesgo de la app: el botón compartido en el token de
          peligro, a todo el ancho al pie (como el guardar de las demás). */}
      <div className={pf.acciones}>
        <Button type="submit" variant="danger" size="grande" disabled={!listo || pendiente} loading={pendiente} className={APAGADO_LEGIBLE}>
          {pendiente ? "Borrando…" : "Borrar mi cuenta"}
        </Button>
        <p id="borrar-confirmacion-error" role="alert" className={pf.estado} data-tono="error">
          {error ?? ""}
        </p>
      </div>

      <GuardarEnLaBarra form={ID_FORM} desactivado={!listo || pendiente} className={v.peligroEnBarra}>
        {pendiente ? "Borrando…" : "Borrar"}
      </GuardarEnLaBarra>
    </form>
  );
}
