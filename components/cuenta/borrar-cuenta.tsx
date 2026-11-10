"use client";

/**
 * El formulario de «Borrar mi cuenta»: escribe BORRAR y el botón se enciende.
 * La action vuelve a comprobarlo (`app/(app)/ajustes/borrar-cuenta/actions.ts`).
 */
import { LIMITE_CONFIRMACION } from "@/lib/athlete/limites";
import { useActionState, useState } from "react";

import { borrarMiCuentaAction, type EstadoDelBorrado } from "@/app/(app)/ajustes/borrar-cuenta/actions";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { PALABRA_DE_CONFIRMACION, confirmacionValida } from "@/lib/rgpd/borrar-mi-cuenta";

export function BorrarCuenta() {
  const [estado, accion, pendiente] = useActionState<EstadoDelBorrado, FormData>(borrarMiCuentaAction, null);
  const [texto, setTexto] = useState("");
  const listo = confirmacionValida(texto);

  return (
    <form action={accion} className="flex flex-col gap-5">
      <Campo id="borrar-confirmacion" etiqueta={`Escribe ${PALABRA_DE_CONFIRMACION}`} error={estado?.error}>
        <Input
          name="confirmacion"
          value={texto}
          maxLength={LIMITE_CONFIRMACION}
          onChange={(e) => setTexto(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
      </Campo>
      {/* La acción de más riesgo de la app en la forma de las principales
          (pulido 9-nov, C-28): la píldora `grande`, en el token de peligro.
          Desactivada conserva el contorno rojo (lo pone la variante). */}
      <Button
        type="submit"
        variant="danger"
        size="grande"
        disabled={!listo || pendiente}
        loading={pendiente}
        className="sm:w-auto sm:self-start"
      >
        Borrar mi cuenta
      </Button>
    </form>
  );
}
