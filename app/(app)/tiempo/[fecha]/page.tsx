import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { sumarDias, tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { calorDelDia } from "@/lib/meteo/calor-del-dia";
import { graficaDelDia } from "@/lib/meteo/grafica-del-dia";
import { mejorHora } from "@/lib/meteo/mejor-hora";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { DIAS_DE_PREVISION, dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { posicionDelDispositivo, posicionParaLaVista } from "@/lib/meteo/posicion-del-tiempo";
import { hayHueco } from "@/lib/meteo/sitios";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { leerElTiempoCompleto } from "@/lib/meteo/tiempo-del-dia";
import { textoDeLaLectura, ventanasSecas } from "@/lib/meteo/ventanas-secas";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { TiempoSinCargar } from "@/components/meteo/aviso-del-tiempo";
import { DiasDelTiempo } from "@/components/meteo/dias-del-tiempo";
import { InvitacionAlTiempo } from "@/components/meteo/invitacion-al-tiempo";
import { SelectorDeSitios } from "@/components/meteo/selector-de-sitios";
import { GraficaDelTiempo } from "@/components/meteo/grafica-del-tiempo";
import { PieDelTiempo } from "@/components/meteo/pie-del-tiempo";
import styles from "@/components/meteo/tiempo.module.css";

export const metadata: Metadata = { title: "El tiempo" };

/**
 * LA VISTA COMPLETA DEL TIEMPO (decisión del entrenador, 1-nov-2026): para
 * analizarlo a fondo cuando quiera decidir cuándo salir. Se llega desde el
 * tiempo de la cabecera de «Hoy» y tocando un día de «Próximos días»; sin
 * entrada en el menú.
 *
 *   1. Los 7 días arriba como selector (`DiasDelTiempo`, el mismo resumen que
 *      «Próximos días»).
 *   2. La gráfica por horas del día elegido (`GraficaDelTiempo`): curva de
 *      temperatura, barras de lluvia, viento con flecha y rachas, la noche
 *      sombreada con amanecer y atardecer, y la banda de la mejor hora.
 *   3. La mejor hora de cada sesión pendiente al aire libre de ese día
 *      (`lib/meteo/mejor-hora.ts`, regla nuestra con sus parámetros).
 *   4. El calor (WBGT) por horas, SOLO si alguna hora útil pasa el umbral del
 *      aviso de calor (`lib/meteo/calor-del-dia.ts`).
 *
 * `fecha` va de hoy a hoy+6 (Madrid); fuera, a hoy. Todo sale de UNA petición
 * de 7 días (`leerElTiempoCompleto`), del sitio que diga `posicionDelTiempo`
 * (la guardada, o donde está si concedió «usar mi ubicación»). Sin localidad
 * guardada, la invitación (`InvitacionAlTiempo`); al abrir no se pide GPS.
 */
export default async function TiempoPage({
  params,
  searchParams,
}: {
  params: Promise<{ fecha: string }>;
  searchParams: Promise<{ sitio?: string | string[] }>;
}) {
  const { fecha } = await params;
  const crudo = (await searchParams).sitio;
  // Un id de sitio guardado o «buscado»; nunca coordenadas.
  const sitio = typeof crudo === "string" && /^(buscado|[0-9a-f-]{36})$/.test(crudo) ? crudo : null;
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !dentroDeLaPrevision(fecha, hoy)) {
    redirect(`/tiempo/${hoy}${sitio ? `?sitio=${sitio}` : ""}`);
  }

  return (
    <Pantalla>
      <Page>
        <Link
          href="/"
          transitionTypes={VOLVER}
          className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg-muted)] pulsable hover:text-[color:var(--color-fg)]"
        >
          <Icon name="atras" className="size-5" aria-hidden />
          Hoy
        </Link>
        <h1 className="mb-4 text-[length:var(--fs-8)] leading-tight font-bold tracking-[-0.025em] text-[color:var(--color-fg)]">
          El tiempo
        </h1>
        <Suspense fallback={<div className={`esqueleto ${styles.esperandoVista}`} aria-hidden />}>
          <ElTiempo fecha={fecha} hoy={hoy} sitio={sitio} />
        </Suspense>
      </Page>
    </Pantalla>
  );
}

async function ElTiempo({ fecha, hoy, sitio }: { fecha: string; hoy: string; sitio: string | null }) {
  const [p, { sitios }, dispositivo] = await Promise.all([
    posicionParaLaVista(sitio),
    leerMisSitios(),
    posicionDelDispositivo(),
  ]);
  if (!p) return <InvitacionAlTiempo />;
  const consulta = sitio ? `?sitio=${sitio}` : "";
  const selector = (
    <SelectorDeSitios
      fecha={fecha}
      sitios={sitios.map((s) => ({ id: s.id, nombre: s.nombre, principal: s.principal }))}
      viendo={{ origen: p.origen, id: p.id, nombre: p.nombre, lat: p.lat, lon: p.lon }}
      dispositivo={dispositivo != null}
      hayHueco={hayHueco(sitios)}
    />
  );

  const [c, sesiones] = await Promise.all([
    leerElTiempoCompleto({ lat: p.lat, lon: p.lon, fecha }),
    // Para resaltar los días y para la mejor hora: si falla, [] (lo loguea).
    fetchMyAssignments({ from: hoy, to: sumarDias(hoy, DIAS_DE_PREVISION - 1) }),
  ]);
  if (c.estado === "error") {
    return (
      <div className={styles.vista}>
        {selector}
        <TiempoSinCargar />
      </div>
    );
  }

  const alAireLibre = sesiones.filter((s) => s.status === "planned" && llevaTiempo(s));
  const conSesion = new Set(alAireLibre.map((s) => s.scheduled_date));
  const mejores = alAireLibre
    .filter((s) => s.scheduled_date === fecha)
    .map((s) =>
      mejorHora(c.franjas, c.luz, c.ahoraIso, {
        titulo: tituloConTipo(s.title, s.tipo),
        duracionS: s.planned?.duration_s ?? null,
        esCarrera: s.discipline_code === "carrera",
      }),
    );
  const g = graficaDelDia(c.franjas, c.luz, c.ahoraIso, mejores);
  const calor = calorDelDia(c.franjas, c.ahoraIso);
  const resumen = textoDeLaLectura(ventanasSecas(c.franjas, c.ahoraIso));

  return (
    <div className={styles.vista}>
      {selector}
      <nav className={styles.caja} aria-label="Días">
        <DiasDelTiempo dias={c.dias} hoy={hoy} conSesion={conSesion} seleccionado={fecha} consulta={consulta} />
      </nav>

      <section className={styles.vistaDia} aria-labelledby="tiempo-dia">
        <div className={styles.vistaCabeza}>
          <h2 id="tiempo-dia" className={styles.titulo}>
            {fecha === hoy ? `Hoy, ${tituloDelDia(fecha, hoy).toLowerCase()}` : tituloDelDia(fecha, hoy)}
          </h2>
          <p className={styles.vistaResumen}>{resumen}</p>
        </div>

        {g && (
          <div className={`${styles.caja} ${styles.cajaGrafica}`}>
            <GraficaDelTiempo g={g} clave={`tiempo-${fecha}`} />
          </div>
        )}

        {mejores.length > 0 && (
          <ul className={styles.mejores} aria-label="Mejor hora">
            {mejores.map((m) => (
              <li key={m.titulo} className={styles.mejor} data-estado={m.estado}>
                <span className={styles.mejorMarca} aria-hidden />
                {m.texto}
              </li>
            ))}
          </ul>
        )}

        {calor && (
          <section className={styles.calor} aria-labelledby="tiempo-calor">
            <h3 id="tiempo-calor" className={styles.calorTitulo}>
              Calor (WBGT) para correr
            </h3>
            <ol className={styles.calorHoras}>
              {calor.horas.map((h) => (
                <li
                  key={h.clave}
                  className={styles.calorHora}
                  data-aviso={h.aviso || undefined}
                  aria-label={`${Number(h.hora)}:00, WBGT ${h.wbgt}${h.confianzaBaja ? ", confianza baja" : ""}`}
                >
                  <span aria-hidden className={styles.horaEtiqueta}>
                    {h.hora}
                  </span>
                  <span aria-hidden>
                    {h.wbgt}
                    {h.confianzaBaja ? "*" : ""}
                  </span>
                </li>
              ))}
            </ol>
            {calor.confianzaBaja && <p className={styles.calorNota}>* Humedad baja: puede errar más de 1 °C.</p>}
          </section>
        )}

        <PieDelTiempo sitio={p.sitio} atribucion={ATRIBUCION_OPEN_METEO_ENLACE} />
      </section>
    </div>
  );
}
