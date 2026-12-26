"use client";

/**
 * El formulario de `/consentimientos`: las casillas que le faltan (necesarias)
 * y, si nunca la contestó, la de la IA (opcional). «Seguir» no se activa hasta
 * marcar las necesarias; la de la IA puede quedarse sin marcar.
 */
import { useActionState, useState } from "react";

import { CasillaDeConsentimiento, EnlacesLegales } from "@/components/consentimientos/casilla-de-consentimiento";
import { BotonDeEntrar } from "@/components/entrar/campo-de-entrar";
import { AvisoDeEntrar, estilosDeEntrar as styles } from "@/components/entrar/pantalla-de-entrar";
import { cn } from "@/lib/utils";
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
    <form action={accion} className={cn(styles.form, styles.formJunto)}>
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
        <AvisoDeEntrar>
          <b>No se han podido guardar tus permisos.</b> {estado.error}
        </AvisoDeEntrar>
      ) : null}
      {/* Como antes: no se activa hasta marcar las necesarias. */}
      <BotonDeEntrar enviando="Guardando…" pendiente={enviando} disabled={!listo || enviando}>
        Seguir
      </BotonDeEntrar>
    </form>
  );
}
