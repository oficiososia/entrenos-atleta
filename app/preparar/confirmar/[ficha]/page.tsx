import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { TEXTO_CONFIRMAR_SOLO_EL_INFORME } from "@/lib/consentimientos/textos";
import { exigirPaginaPublica, FICHA } from "@/lib/preparacion-carrera/pagina-publica";

import { confirmarPeticion } from "../../acciones";

/**
 * `/preparar/confirmar/<ficha>` — LA DOBLE CONFIRMACIÓN (TEXTOS §2.1, CHECKLIST
 * B-01..B-04). El enlace del correo NO confirma solo al abrirse (los antivirus
 * de correo abren los enlaces): confirma el botón. «Confirmar solo el
 * informe» guarda la retirada de la casilla comercial. `no-vale` y
 * `caducada` son los dos finales malos.
 */

export const metadata: Metadata = { title: "Confirma tu correo", robots: { index: false, follow: false } };

export default async function ConfirmarPage({ params, searchParams }: { params: Promise<{ ficha: string }>; searchParams: Promise<{ solo?: string }> }) {
  await exigirPaginaPublica();
  const { ficha } = await params;
  const { solo } = await searchParams;

  if (ficha === "caducada" || ficha === "no-vale" || !FICHA.test(ficha)) {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo={ficha === "caducada" ? "Este enlace ha caducado" : "Este enlace no vale"} />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)] leading-snug text-[color:var(--color-fg)]">
            {ficha === "caducada"
              ? "Pasaron más de 72 horas y hemos borrado la petición. Si aún quieres tu informe, pídelo otra vez desde la página de la carrera."
              : "Ya se usó o no es correcto. Si ya confirmaste, tu informe está en el enlace que te mandamos."}
          </p>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }

  const confirmar = confirmarPeticion.bind(null, ficha, false);
  const soloInforme = confirmarPeticion.bind(null, ficha, true);
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Confirma tu correo">Al confirmar preparamos tu informe y te lo dejamos en tu enlace personal.</TituloDeEntrada>
      <TarjetaDeEntrada>
        <div className="grid gap-3">
          <form action={confirmar}>
            <Button type="submit" variant="oro" size="grande">
              Confirmar mi correo
            </Button>
          </form>
          <form action={soloInforme} className="grid gap-2">
            <p className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">
              {solo === "informe" ? "Pediste también correos del entrenador y ya no los quieres:" : "Si marcaste recibir correos del entrenador y ya no los quieres:"}
            </p>
            <Button type="submit" variant="outline" size="grande">
              {TEXTO_CONFIRMAR_SOLO_EL_INFORME}
            </Button>
          </form>
        </div>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
