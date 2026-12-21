"use client";

/**
 * El formulario de `/consentimientos`: las casillas que le faltan (necesarias)
 * y, si nunca la contestó, la de la IA (opcional). «Seguir» no se activa hasta
 * marcar las necesarias; la de la IA puede quedarse sin marcar.
 */
import { useActionState, useState } from "react";

import { CasillaDeConsentimiento, EnlacesLegales } from "@/components/consentimientos/casilla-de-consentimiento";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { Button } from "@/components/ui/button";
import { NOMBRE_CONSENTIMIENTO, type TipoDeConsentimiento } from "@/lib/consentimientos/textos";

import { aceptarAlEntrarAction, type EstadoAlEntrar } from "./actions";

export function FormularioAlEntrar({
  faltan,
  textos,
  preguntaIa,
}: {
  faltan: TipoDeConsentimiento[];
  textos: Record<TipoDeConsentimiento, string>;
  preguntaIa: boolean;
}) {
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({});
  const [estado, accion, enviando] = useActionState<EstadoAlEntrar, FormData>(aceptarAlEntrarAction, null);
  const listo = faltan.every((t) => marcadas[t]);
  const poner = (t: string) => (v: boolean) => setMarcadas((m) => ({ ...m, [t]: v }));

  return (
    <form action={accion} className="flex flex-col gap-4">
      {faltan.map((t) => (
        <CasillaDeConsentimiento
          key={t}
          id={t}
          nombre={t}
          titulo={NOMBRE_CONSENTIMIENTO[t]}
          texto={textos[t]}
          marcada={Boolean(marcadas[t])}
          alCambiar={poner(t)}
          enlaces={t === "terminos" ? <EnlacesLegales /> : undefined}
        />
      ))}
      {preguntaIa ? (
        <>
          <input type="hidden" name="pregunta_ia" value="1" />
          <CasillaDeConsentimiento
            id="ia_salud"
            nombre="ia_salud"
            titulo={NOMBRE_CONSENTIMIENTO.ia_salud}
            texto={textos.ia_salud}
            marcada={Boolean(marcadas.ia_salud)}
            alCambiar={poner("ia_salud")}
            opcional
          />
        </>
      ) : null}
      {estado?.error ? (
        <AvisoEnLinea tono="error" titulo="No se han podido guardar tus permisos">
          {estado.error}
        </AvisoEnLinea>
      ) : null}
      <Button type="submit" variant="oro" size="grande" disabled={!listo || enviando} loading={enviando}>
        Seguir
      </Button>
    </form>
  );
}
