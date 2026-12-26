import type { Metadata } from "next";

import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { FilaDeAjustes, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import v from "@/components/cuenta/subpantallas.module.css";
import { FilaDeConsentimiento } from "@/components/consentimientos/fila-de-consentimiento";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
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
 *
 * Con la base de iPhone (23-dic-2026): un grupo de filas por permiso
 * (`components/consentimientos/fila-de-consentimiento.tsx`) y, al final, el
 * grupo «Textos» con los términos y la política. Mientras se lee, `loading.tsx`.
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
          <GruposDeAjustes>
            {lectura.ok ? (
              TIPOS_DE_CONSENTIMIENTO.map((t) => {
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
              })
            ) : (
              <GrupoDeAjustes id="privacidad-fallo">
                <p role="alert" className={v.nota} data-tono="error">
                  No se han podido leer tus permisos. Recarga la página.
                </p>
              </GrupoDeAjustes>
            )}

            {/* Los textos enteros, siempre a mano (R-08). Páginas públicas. */}
            <GrupoDeAjustes id="privacidad-textos" titulo="Textos">
              <FilaDeAjustes href="/terminos" titulo="Términos de uso" />
              <FilaDeAjustes href="/privacidad" titulo="Política de privacidad" />
            </GrupoDeAjustes>
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
