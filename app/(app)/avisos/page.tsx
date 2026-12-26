import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Page } from "@/components/layout/layouts";
import { Pantalla, Revelado } from "@/components/layout/transiciones";
import { AvisosEsqueleto } from "@/components/avisos/esqueleto";
import { AvisosFallo } from "@/components/avisos/fallo";
import { PantallaDeAvisos } from "@/components/avisos/pantalla-de-avisos";
import { requireAthlete } from "@/lib/auth";
import { agrupar } from "@/lib/avisos/componer";
import { calladosDelServidor, COOKIE_DE_CALLADOS } from "@/lib/avisos/callados";
import { leerAvisos } from "@/lib/avisos/leer";
import { atletaCorto, COOKIE_DE_LEIDOS } from "@/lib/avisos/leidos";
import { leerPendientes } from "@/lib/avisos/pendientes";
import s from "@/components/avisos/avisos.module.css";

export const metadata: Metadata = { title: "Avisos" };

/**
 * «AVISOS»: la pantalla de detrás de la campana de «Hoy». Lo que te falta por
 * hacer y lo que ha pasado, por días («Hoy», «Esta semana», «Antes»), cada
 * aviso con su sitio exacto.
 *
 * Todo se compone en el servidor (`lib/avisos/leer.ts`): cuatro lecturas
 * pequeñas con tope, dos de adorno y las dos de los pendientes, a la vez. Lo
 * leído y lo callado («Ahora no») lo recuerda el dispositivo en dos cookies
 * (`lib/avisos/leidos.ts`, `lib/avisos/callados.ts`), que el servidor lee aquí
 * para pintar ya lo que se va a ver: al despertar la página no se mueve nada.
 */
export default function AvisosPage() {
  return (
    <Pantalla>
      <Page className={s.pagina}>
        <Revelado fallback={<AvisosEsqueleto />}>
          <Avisos />
        </Revelado>
      </Page>
    </Pantalla>
  );
}

async function Avisos() {
  // FUERA de todo try: `requireAthlete` redirige y un redirect viaja como excepción.
  const athlete = await requireAthlete();
  const ahora = new Date();
  const [lectura, pendientes, galletas] = await Promise.all([
    leerAvisos(athlete, { ahora }),
    leerPendientes(athlete),
    cookies(),
  ]);
  if (lectura.estado === "fallo") return <AvisosFallo />;
  return (
    <PantallaDeAvisos
      atleta={atletaCorto(athlete.id)}
      leidosDelServidor={galletas.get(COOKIE_DE_LEIDOS)?.value ?? ""}
      calladosDelServidor={calladosDelServidor(galletas.get(COOKIE_DE_CALLADOS)?.value, ahora.getTime())}
      grupos={agrupar(lectura.avisos, ahora)}
      pendientes={pendientes.ids}
      conectable={pendientes.conectable}
      incompleto={lectura.incompleto}
    />
  );
}
