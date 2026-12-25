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
import { CLASE_FILA, ContenidoDeFila, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { LienzoDeRutas } from "@/components/rutas/marco";
import { CLASE_ICONO_DEL_VACIO, NotaDeRutas, VacioDeRutas } from "@/components/rutas/seccion";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { CrearSegmento } from "@/components/segmentos/crear-segmento";
import { CrearSegmentoEsqueleto, ElegirSalidaEsqueleto } from "@/components/segmentos/esqueletos";
import { A_SEGMENTOS, CabeceraDeSegmentos, type VueltaDeSegmentos } from "@/components/segmentos/marco";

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
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas con su vuelta (`CabeceraDeSegmentos`) y las salidas, en filas
 * de un grupo.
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
  const deLaLista = de === "lista";

  return (
    <LienzoDeRutas>
      {actividad ? (
        <Suspense fallback={<Esperando vuelta={deLaLista ? A_ELEGIR : aLaActividad(actividad)} />}>
          <DeLaActividad id={actividad} anoActual={anoActual} deLaLista={deLaLista} />
        </Suspense>
      ) : ruta ? (
        <Suspense fallback={<Esperando vuelta={aLaRuta(ruta)} deRuta />}>
          <DeLaRuta id={ruta} />
        </Suspense>
      ) : (
        <Suspense fallback={<EsperandoLaLista />}>
          <ElegirActividad anoActual={anoActual} />
        </Suspense>
      )}
    </LienzoDeRutas>
  );
}

/** Adónde vuelve: a la lista de segmentos, a elegir otra salida, o a la actividad o la ruta desde la que se entró. */
const A_ELEGIR: VueltaDeSegmentos = { href: "/rutas/segmentos/nuevo", texto: "Actividades" };
const aLaRuta = (id: string): VueltaDeSegmentos => ({ href: `/rutas/${id}`, texto: "Ruta" });
const aLaActividad = (id: string): VueltaDeSegmentos => ({ href: `/actividades/${id}`, texto: "Actividad" });

const TITULO = "Crear segmento";
/** Lo que dice la pantalla de elegir (la misma línea en su `loading.tsx`). */
const ELIGE = "Elige la salida de la que quieres sacar el trozo.";

/** Con una salida o una ruta: la cabecera con su línea en hueso y la silueta de crear. */
function Esperando({ vuelta, deRuta = false }: { vuelta: VueltaDeSegmentos; deRuta?: boolean }) {
  return (
    <>
      <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} descripcion={null} />
      <CrearSegmentoEsqueleto deRuta={deRuta} />
    </>
  );
}

/** Sin elegir: lo mismo que pinta `loading.tsx`. */
function EsperandoLaLista() {
  return (
    <>
      <CabeceraDeSegmentos titulo={TITULO} descripcion={ELIGE} />
      <ElegirSalidaEsqueleto />
    </>
  );
}

/** El mediodía de un día local, para escribirlo como fecha sin que la zona horaria lo mueva. */
const mediodia = (dia: string) => `${dia}T12:00:00Z`;

async function DeLaActividad({ id, anoActual, deLaLista }: { id: string; anoActual: number; deLaLista: boolean }) {
  const vuelta = deLaLista ? A_ELEGIR : aLaActividad(id);
  const lectura = await leerOrigenDeActividad(id);
  if (lectura.estado !== "ok" || !lectura.datos) {
    return (
      <>
        <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} />
        <NotaDeRutas>
          {lectura.estado === "ok" ? "Esta actividad no tiene un recorrido del que sacar un segmento." : "No se ha podido leer la actividad. Recarga la página."}
        </NotaDeRutas>
      </>
    );
  }
  const origen = lectura.datos;
  return (
    <>
      <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} descripcion={`${origen.nombre} · ${fechaDeTabla(mediodia(origen.dia), anoActual)}`} />
      <CrearSegmento origen={origen} />
    </>
  );
}

async function DeLaRuta({ id }: { id: string }) {
  const lectura = await leerOrigenDeRuta(id);
  if (lectura.estado !== "ok" || !lectura.datos) {
    return (
      <>
        <CabeceraDeSegmentos vuelta={lectura.estado === "ok" ? A_SEGMENTOS : aLaRuta(id)} titulo={TITULO} />
        <NotaDeRutas>
          {lectura.estado === "ok" ? "Esta ruta no tiene un recorrido del que sacar un segmento." : "No se ha podido leer la ruta. Recarga la página."}
        </NotaDeRutas>
      </>
    );
  }
  const origen = lectura.datos;
  return (
    <>
      <CabeceraDeSegmentos vuelta={aLaRuta(id)} titulo={TITULO} descripcion={`${origen.nombre} · ${NOMBRE_DEL_DEPORTE[origen.deporte]}`} />
      <CrearSegmento origen={origen} />
    </>
  );
}

async function ElegirActividad({ anoActual }: { anoActual: number }) {
  const lectura = await leerActividadesConRecorrido();
  if (lectura.estado !== "ok") {
    return (
      <>
        <CabeceraDeSegmentos titulo={TITULO} />
        <NotaDeRutas>No se han podido leer tus actividades. Recarga la página.</NotaDeRutas>
      </>
    );
  }
  const salidas = lectura.datos;
  if (salidas.length === 0) {
    return (
      <>
        <CabeceraDeSegmentos titulo={TITULO} />
        <VacioDeRutas
          icono={<Flag className={CLASE_ICONO_DEL_VACIO} aria-hidden />}
          titulo="Aún no hay salidas con GPS"
          accion={
            <Link href="/rutas" className={buttonClassName({ variant: "outline", size: "lg", className: "w-full" })}>
              Ir a Mis rutas
            </Link>
          }
        >
          Un segmento sale de una salida tuya de bici o de carrera con recorrido. Cuando llegue una, la verás aquí. También
          puedes sacarlo de una ruta guardada: ábrela y toca «Crear segmento».
        </VacioDeRutas>
      </>
    );
  }
  return (
    <>
      <CabeceraDeSegmentos titulo={TITULO} descripcion={ELIGE} />
      <GruposDeAjustes>
        <GrupoDeAjustes id="segmento-salidas" titulo="Tus salidas con recorrido">
          {salidas.map((s) => (
            <Link key={s.id} href={`/rutas/segmentos/nuevo?actividad=${s.id}&de=lista`} transitionTypes={IR_AL_DETALLE} className={CLASE_FILA}>
              <ContenidoDeFila
                titulo={<span className={r.nombre}>{s.nombre}</span>}
                detalle={`${NOMBRE_DEL_DEPORTE[s.deporte]} · ${fechaDeTabla(mediodia(s.dia), anoActual)}`}
                valor={s.distanciaM != null ? <span className="tabular-nums">{kmSolos(s.distanciaM)} km</span> : undefined}
              />
            </Link>
          ))}
        </GrupoDeAjustes>
      </GruposDeAjustes>
    </>
  );
}
