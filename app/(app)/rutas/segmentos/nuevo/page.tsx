import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flag } from "lucide-react";

import { esIdConTraza } from "@/lib/actividades/fusion";
import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { NOMBRE_DEL_DEPORTE } from "@/lib/rutas/mis-rutas";
import { fechaDeTabla, kmSolos } from "@/lib/segmentos/resumen";
import { leerActividadesConRecorrido, leerOrigenDeActividad, leerOrigenDeRuta } from "@/lib/segmentos/segmentos-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { CrearSegmento } from "@/components/segmentos/crear-segmento";
import rutas from "@/components/rutas/mis-rutas.module.css";
import styles from "@/components/segmentos/segmentos.module.css";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Crear segmento" };

/**
 * CREAR UN SEGMENTO («Mis segmentos», 18-nov-2026). En la misma ruta:
 *   · sin nada: sus últimas salidas con recorrido (las de intervals.icu y las
 *     de TrainingPeaks, cada una una vez), para elegir una (se llega desde
 *     «Crear» en la lista);
 *   · con `?actividad=<id>`: esa salida, con el perfil y los dos tiradores
 *     (`CrearSegmento`). Se llega también desde el detalle de la actividad;
 *   · con `?ruta=<id>`: una ruta guardada de «Mis rutas», en la MISMA pantalla
 *     (sin el tiempo: nadie la ha recorrido). Se llega desde la ruta.
 *
 * En la URL va solo el id de la actividad o de la ruta (y `de=lista` si la
 * actividad se eligió aquí, para saber adónde vuelve): ni coordenadas ni
 * distancias. Aquí solo se lee; guardar es una action.
 */
export default async function NuevoSegmentoPage({
  searchParams,
}: {
  searchParams: Promise<{ actividad?: string | string[]; ruta?: string | string[]; de?: string | string[] }>;
}) {
  const { actividad: crudo, ruta: rutaCruda, de } = await searchParams;
  const actividad = typeof crudo === "string" ? crudo : null;
  const ruta = actividad === null && typeof rutaCruda === "string" ? rutaCruda : null;
  if (actividad !== null && !esIdConTraza(actividad)) notFound();
  if (ruta !== null && !/^[0-9a-f-]{36}$/.test(ruta)) notFound();
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));

  return (
    <Pantalla>
      <Cielo>
        <Page>
          <Suspense fallback={<Esperando />}>
            {actividad ? (
              <DeLaActividad id={actividad} anoActual={anoActual} deLaLista={de === "lista"} />
            ) : ruta ? (
              <DeLaRuta id={ruta} />
            ) : (
              <ElegirActividad anoActual={anoActual} />
            )}
          </Suspense>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

/** Adónde vuelve: a la lista de segmentos, a elegir otra salida, o a la actividad o la ruta desde la que se entró. */
type Vuelta = { a: "segmentos" } | { a: "elegir" } | { a: "actividad"; id: string } | { a: "ruta"; id: string };

function Cabecera({ meta, vuelta }: { meta?: string; vuelta: Vuelta }) {
  const [href, texto] =
    vuelta.a === "segmentos"
      ? ["/rutas/segmentos", "Segmentos"]
      : vuelta.a === "elegir"
        ? ["/rutas/segmentos/nuevo", "Actividades"]
        : vuelta.a === "ruta"
          ? [`/rutas/${vuelta.id}`, "Ruta"]
          : [`/actividades/${vuelta.id}`, "Actividad"];
  return (
    <header className={rutas.cabecera}>
      <Link href={href} transitionTypes={VOLVER} className={`pulsable ${rutas.volver}`}>
        <Icon name="atras" className="size-5" aria-hidden />
        {texto}
      </Link>
      <h1 className={rutas.titularRuta}>Crear segmento</h1>
      {meta && <p className={rutas.meta}>{meta}</p>}
    </header>
  );
}

function Esperando() {
  return (
    <div className={rutas.columna}>
      <header className={rutas.cabecera}>
        <div className="esqueleto h-10 w-3/4 rounded-[var(--radio-pequeno)]" aria-hidden />
      </header>
      <div className="esqueleto h-64 rounded-[var(--radio-tarjeta)]" aria-hidden />
      <div className="esqueleto h-72 rounded-[var(--radio-tarjeta)]" aria-hidden />
    </div>
  );
}

/** El mediodía de un día local, para escribirlo como fecha sin que la zona horaria lo mueva. */
const mediodia = (dia: string) => `${dia}T12:00:00Z`;

async function DeLaActividad({ id, anoActual, deLaLista }: { id: string; anoActual: number; deLaLista: boolean }) {
  const vuelta: Vuelta = deLaLista ? { a: "elegir" } : { a: "actividad", id };
  const lectura = await leerOrigenDeActividad(id);
  if (lectura.estado !== "ok" || !lectura.datos) {
    return (
      <div className={rutas.columna}>
        <Cabecera vuelta={vuelta} />
        <p className={`vidrio ${rutas.aviso}`}>
          {lectura.estado === "ok" ? "Esta actividad no tiene un recorrido del que sacar un segmento." : "No se ha podido leer la actividad."}
        </p>
      </div>
    );
  }
  const origen = lectura.datos;
  return (
    <div className={rutas.columna}>
      <Cabecera meta={`${origen.nombre} · ${fechaDeTabla(mediodia(origen.dia), anoActual)}`} vuelta={vuelta} />
      <CrearSegmento origen={origen} />
    </div>
  );
}

async function DeLaRuta({ id }: { id: string }) {
  const vuelta: Vuelta = { a: "ruta", id };
  const lectura = await leerOrigenDeRuta(id);
  if (lectura.estado !== "ok" || !lectura.datos) {
    return (
      <div className={rutas.columna}>
        <Cabecera vuelta={lectura.estado === "ok" ? { a: "segmentos" } : vuelta} />
        <p className={`vidrio ${rutas.aviso}`}>
          {lectura.estado === "ok" ? "Esta ruta no tiene un recorrido del que sacar un segmento." : "No se ha podido leer la ruta."}
        </p>
      </div>
    );
  }
  const origen = lectura.datos;
  return (
    <div className={rutas.columna}>
      <Cabecera meta={`${origen.nombre} · ${NOMBRE_DEL_DEPORTE[origen.deporte]}`} vuelta={vuelta} />
      <CrearSegmento origen={origen} />
    </div>
  );
}

async function ElegirActividad({ anoActual }: { anoActual: number }) {
  const lectura = await leerActividadesConRecorrido();
  if (lectura.estado !== "ok") {
    return (
      <div className={rutas.columna}>
        <Cabecera vuelta={{ a: "segmentos" }} />
        <p className={`vidrio ${rutas.aviso}`}>No se han podido leer tus actividades.</p>
      </div>
    );
  }
  const salidas = lectura.datos;
  return (
    <div className={rutas.columna}>
      <Cabecera vuelta={{ a: "segmentos" }} />
      {salidas.length === 0 ? (
        <EmptyState icon={<Flag className="size-6" aria-hidden />} title="Aún no hay salidas con GPS" />
      ) : (
        <div className={cn("vidrio concentrica", styles.tarjetaTabla)}>
          <table className={styles.tabla} aria-label="Tus salidas con recorrido">
            <thead>
              <tr>
                <th scope="col" className={styles.th}>
                  Actividad
                </th>
                <th scope="col" className={styles.th}>
                  Fecha
                </th>
                <th scope="col" className={styles.th}>
                  km
                </th>
              </tr>
            </thead>
            <tbody>
              {salidas.map((s) => (
                <tr key={s.id} className={styles.fila}>
                  <td className={cn(styles.td, styles.celdaNombre)}>
                    <Link href={`/rutas/segmentos/nuevo?actividad=${s.id}&de=lista`} className={cn(styles.enlaceDeFila, styles.nombre)}>
                      {s.nombre}
                    </Link>
                    <span className={styles.medidas}>{NOMBRE_DEL_DEPORTE[s.deporte]}</span>
                  </td>
                  <td className={styles.td}>{fechaDeTabla(mediodia(s.dia), anoActual)}</td>
                  <td className={styles.td}>{s.distanciaM != null ? kmSolos(s.distanciaM) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
