import type { Metadata } from "next";

import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { FilaDeConsentimiento } from "@/components/consentimientos/fila-de-consentimiento";
import { Cielo } from "@/components/layout/cielo";
import { Page, Prose } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { todayIso } from "@/lib/athlete/agenda";
import { conTutor, leerMisConsentimientos } from "@/lib/consentimientos/mis-consentimientos";
import { TIPOS_DE_CONSENTIMIENTO, VERSIONES, textoDe } from "@/lib/consentimientos/textos";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Privacidad y consentimientos" };

/**
 * Ajustes › «Privacidad y consentimientos» (auditoría 10-nov, R-01 y R-08):
 * los tres permisos con su estado y su fecha, el texto que aceptó, y darlos o
 * RETIRARLOS aquí mismo, con lo que pasa en una línea. Lee y escribe con su
 * sesión (lib/consentimientos/mis-consentimientos.ts).
 */
export default async function PrivacidadPage() {
  const athlete = await requireAthlete();
  const lectura = await leerMisConsentimientos(await createClient(), athlete.id);
  const tutor = conTutor(athlete.birthdate, todayIso());

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Privacidad"
            descripcion="Tus permisos: los das y los retiras cuando quieras."
          />
          <Prose>
            {lectura.ok ? (
              <div className="flex flex-col gap-3">
                {TIPOS_DE_CONSENTIMIENTO.map((t) => {
                  const e = lectura.estado[t];
                  return (
                    <FilaDeConsentimiento
                      key={t}
                      tipo={t}
                      texto={textoDe(t, tutor)}
                      estado={{
                        otorgado: e ? e.otorgado : null,
                        en: e?.en ?? null,
                        textoAnterior: Boolean(e?.otorgado && e.version !== VERSIONES[t]),
                      }}
                      necesitaSalud={t === "ia_salud" && lectura.estado.salud?.otorgado !== true}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="vidrio p-4 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                No se han podido leer tus permisos. Recarga la página.
              </p>
            )}
          </Prose>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
