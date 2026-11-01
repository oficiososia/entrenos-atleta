"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Star, Sunrise, Sunset, Umbrella, Wind } from "lucide-react";
import { toast } from "sonner";

import { cardinalDe } from "@/lib/meteo/cardinal";
import type { Localidad } from "@/lib/meteo/localidad";
import { ICONO_DICHO } from "@/lib/meteo/resumen-del-dia";
import type { DiaDeLaVista } from "@/lib/meteo/vista-del-dia";
import type { VistaCompletaDelTiempo } from "@/lib/meteo/vista-del-tiempo";
import { cn } from "@/lib/utils";

import { TiempoSinCargar } from "./aviso-del-tiempo";
import { DiasDelTiempo } from "./dias-del-tiempo";
import { GraficaDelTiempo } from "./grafica-del-tiempo";
import { HorasDelDia } from "./horas-del-dia";
import { IconoDelTiempoVista } from "./icono-del-tiempo";
import { InvitacionAlTiempo } from "./invitacion-al-tiempo";
import { PieDelTiempo } from "./pie-del-tiempo";
import { AccionesDelSitio, SelectorDeSitios } from "./selector-de-sitios";
import { abrirSitio, guardarSitio, hacerPrincipal, quitarSitio } from "./sitios-actions";
import styles from "./vista-del-tiempo.module.css";

/**
 * LA VISTA «EL TIEMPO» (`/tiempo/[fecha]`), en el cliente. Llega con los SIETE
 * días ya masticados de un sitio (`leerLaVistaDelTiempo`), así que:
 *
 *   · cambiar de DÍA no vuelve al servidor: se elige otro de la lista y la
 *     URL pasa a `/tiempo/<fecha>` con `history.replaceState` (Next la
 *     sincroniza; ni se remonta la pantalla ni se pierde el desplazamiento);
 *   · cambiar de SITIO pide la vista de ese sitio a la action `abrirSitio`
 *     (UNA petición de 7 días) sin salir de la pantalla: lo de ahora se
 *     atenúa mientras llega y la URL pasa a `?sitio=<id>` (o `buscado`). Las
 *     coordenadas nunca van en la URL;
 *   · guardar, hacer principal y quitar van por sus actions y después se
 *     vuelve a abrir el sitio que toca.
 *
 * Lo que se ve, de arriba abajo: la fila de sitios, los siete días, la
 * cabecera del día (el sitio y sus acciones, el día, ahora o la máxima, la
 * línea de las horas secas, amanecer, atardecer, lluvia y viento), la mejor
 * hora de cada sesión, las horas —en el móvil una TABLA con una fila por hora
 * (`HorasDelDia`); desde 768 px, la gráfica con una columna por hora
 * (`GraficaDelTiempo`)—, el calor para correr si lo hay, y el pie.
 */
export function VistaDelTiempo({
  inicial,
  fechaInicial,
  atribucion,
}: {
  inicial: Exclude<VistaCompletaDelTiempo, { estado: "sin-sitios" }>;
  fechaInicial: string;
  atribucion: string;
}) {
  const [vista, setVista] = useState<VistaCompletaDelTiempo>(inicial);
  const [fecha, setFecha] = useState(fechaInicial);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  // La URL que pintó el servidor. Las actions que dejan una cookie o revalidan
  // (abrir un sitio buscado, guardar, principal, quitar) hacen que Next vuelva a
  // pedir la página de la URL ACTUAL; si el día o el sitio ya no son los de esa
  // primera URL, sería otra página y la pantalla se remontaría con su esqueleto.
  // Mientras corren, la URL vuelve a la del servidor y después a la que toca.
  const urlDelServidor = useRef<string | null>(null);
  useEffect(() => {
    urlDelServidor.current = window.location.pathname + window.location.search;
  }, []);
  const sinRemontar = async <T,>(accion: () => Promise<T>): Promise<T> => {
    const actual = window.location.pathname + window.location.search;
    if (urlDelServidor.current) window.history.replaceState(null, "", urlDelServidor.current);
    try {
      return await accion();
    } finally {
      window.history.replaceState(null, "", actual);
    }
  };

  if (vista.estado === "sin-sitios") return <InvitacionAlTiempo />;

  /** `?sitio=` de lo que se está viendo (nada = el de siempre). */
  const consultaDe = (v: Exclude<VistaCompletaDelTiempo, { estado: "sin-sitios" }>) =>
    v.viendo.origen === "buscado" ? "?sitio=buscado" : v.viendo.origen === "guardado" && v.viendo.id ? `?sitio=${v.viendo.id}` : "";
  const cambiarUrl = (f: string, consulta: string) => window.history.replaceState(null, "", `/tiempo/${f}${consulta}`);

  const elegirDia = (f: string) => {
    setFecha(f);
    cambiarUrl(f, consultaDe(vista));
  };

  const abrir = (peticion: { sitio: string | null } | { buscado: Localidad }, despues?: () => void) => {
    setError(null);
    empezar(async () => {
      const v =
        "buscado" in peticion
          ? await sinRemontar(() =>
              abrirSitio({ buscado: { nombre: peticion.buscado.nombre, lat: peticion.buscado.lat, lon: peticion.buscado.lon } }),
            )
          : await abrirSitio(peticion);
      if (!v) {
        setError("No se ha podido abrir ese sitio.");
        return;
      }
      setVista(v);
      if (v.estado !== "sin-sitios") cambiarUrl(fecha, consultaDe(v));
      despues?.();
    });
  };

  const viendo = vista.viendo;
  const acciones = (
    <AccionesDelSitio
      viendo={viendo}
      hayHueco={vista.hayHueco}
      ocupado={ocupado}
      alGuardar={() =>
        empezar(async () => {
          if (viendo.origen !== "buscado" || !viendo.punto) return;
          const punto = viendo.punto;
          const r = await sinRemontar(() => guardarSitio({ nombre: viendo.nombre, lat: punto.lat, lon: punto.lon }));
          if (r.ok) abrir({ sitio: r.id }, () => toast.success(`Guardado: ${r.nombre}`));
          else setError(r.motivo);
        })
      }
      alHacerPrincipal={() =>
        empezar(async () => {
          if (!viendo.id) return;
          const id = viendo.id;
          const r = await sinRemontar(() => hacerPrincipal({ id }));
          if (r.ok) abrir({ sitio: viendo.id }, () => toast.success(`Principal: ${viendo.nombre}`));
          else setError(r.motivo);
        })
      }
      alQuitar={() =>
        empezar(async () => {
          if (!viendo.id) return;
          const id = viendo.id;
          const quitado = { nombre: viendo.nombre, punto: viendo.punto };
          const r = await sinRemontar(() => quitarSitio({ id }));
          if (r.ok)
            abrir({ sitio: null }, () =>
              toast.success(`Quitado: ${quitado.nombre}`, {
                action: quitado.punto
                  ? {
                      label: "Deshacer",
                      onClick: () =>
                        empezar(async () => {
                          const p = quitado.punto!;
                          const g = await sinRemontar(() => guardarSitio({ nombre: quitado.nombre, lat: p.lat, lon: p.lon }));
                          if (g.ok) abrir({ sitio: g.id });
                          else setError(g.motivo);
                        }),
                    }
                  : undefined,
              }),
            );
          else setError(r.motivo);
        })
      }
    />
  );

  const dia = vista.estado === "ok" ? (vista.dias.find((d) => d.fecha === fecha) ?? vista.dias[0]) : null;
  const conSesion = new Set(vista.estado === "ok" ? vista.dias.filter((d) => d.mejores.length > 0).map((d) => d.fecha) : []);

  return (
    <div className={styles.vista}>
      <SelectorDeSitios
        fecha={fecha}
        sitios={vista.sitios}
        viendo={viendo}
        dispositivo={vista.dispositivo}
        ocupado={ocupado}
        alAbrir={abrir}
      />

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div className={cn(styles.contenido, ocupado && styles.cargando)} aria-busy={ocupado || undefined}>
        {vista.estado === "error" || !dia ? (
          <>
            <TiempoSinCargar />
            <PieDelTiempo sitio={vista.textoDelSitio} atribucion={atribucion} />
          </>
        ) : (
          <>
            <nav className={styles.caja} aria-label="Días">
              <DiasDelTiempo
                dias={vista.dias.map((d) => d.resumen)}
                hoy={vista.hoy}
                conSesion={conSesion}
                seleccionado={dia.fecha}
                consulta={consultaDe(vista)}
                alElegir={elegirDia}
              />
            </nav>

            <CabeceraDelDia dia={dia} sitio={viendo.nombre} principal={viendo.origen === "principal"} acciones={acciones} />

            {dia.mejores.length > 0 && (
              <ul className={styles.mejores} aria-label="Mejor hora">
                {dia.mejores.map((m) => (
                  <li key={m.titulo} className={styles.mejor} data-estado={m.estado}>
                    <span className={styles.mejorMarca} aria-hidden />
                    {m.texto}
                  </li>
                ))}
              </ul>
            )}

            {dia.grafica && (
              <>
                <div className={cn(styles.caja, styles.soloMovil)}>
                  <HorasDelDia g={dia.grafica} titulo={dia.titulo} />
                </div>
                <div className={cn(styles.caja, styles.cajaGrafica, styles.soloAncho)}>
                  <GraficaDelTiempo g={dia.grafica} titulo={dia.titulo} />
                </div>
              </>
            )}

            {dia.calor && <CalorDelDia calor={dia.calor} />}

            <PieDelTiempo sitio={vista.textoDelSitio} atribucion={atribucion} />
          </>
        )}
      </div>
    </div>
  );
}

/** La cabecera del día: el sitio y sus acciones, el día, el número grande y lo que importa en una línea. */
function CabeceraDelDia({
  dia,
  sitio,
  principal,
  acciones,
}: {
  dia: DiaDeLaVista;
  sitio: string;
  principal: boolean;
  acciones: React.ReactNode;
}) {
  const r = dia.resumen;
  const grande = dia.ahora ? dia.ahora.temperaturaC : r.maxC;
  const icono = dia.ahora?.icono ?? r.icono;
  const v = r.viento;
  return (
    <section className={styles.dia} aria-labelledby="tiempo-dia">
      <div className={styles.diaCabeza}>
        <div className={styles.diaNombres}>
          <p className={styles.diaSitio}>
            {principal && <Star className={styles.diaEstrella} aria-label="Principal" />}
            {sitio}
          </p>
          <h2 id="tiempo-dia" className={styles.diaTitulo}>
            {dia.titulo}
          </h2>
        </div>
        {acciones}
      </div>

      <div className={styles.diaCuerpo} data-llueve={r.llueve || undefined}>
        <IconoDelTiempoVista icono={icono} className={styles.diaIcono} />
        <p className={styles.diaGrande}>
          <span className="sr-only">
            {dia.ahora ? `Ahora ${Math.round(grande)} grados` : `Máxima ${Math.round(grande)} grados`}
            {icono ? `, ${ICONO_DICHO[icono]}` : ""}
          </span>
          <span aria-hidden>{Math.round(grande)}°</span>
        </p>
        <div className={styles.diaDatos}>
          <p className={styles.diaExtremos}>
            {dia.ahora ? (
              <>
                <span className="sr-only">Máxima </span>
                <span className={styles.diaMax}>{Math.round(r.maxC)}°</span>
                <span aria-hidden> / </span>
                <span className="sr-only">, mínima </span>
                <span className={styles.diaMin}>{Math.round(r.minC)}°</span>
              </>
            ) : (
              <>
                <span className="sr-only">Mínima </span>
                <span className={styles.diaMin}>
                  <span aria-hidden>/ </span>
                  {Math.round(r.minC)}°
                </span>
              </>
            )}
          </p>
          <p className={styles.diaLectura}>{dia.lectura}</p>
        </div>
      </div>

      <ul className={styles.diaHechos}>
        {dia.luz && (
          <>
            <li aria-label={`Amanece a las ${dia.luz.amanecer}`}>
              <Sunrise className={styles.hechoIcono} aria-hidden />
              {dia.luz.amanecer}
            </li>
            <li aria-label={`Anochece a las ${dia.luz.atardecer}`}>
              <Sunset className={styles.hechoIcono} aria-hidden />
              {dia.luz.atardecer}
            </li>
          </>
        )}
        {r.llueve && r.probLluviaPct != null && (
          <li data-llueve aria-label={`Lluvia hasta ${Math.round(r.probLluviaPct)} %`}>
            <Umbrella className={styles.hechoIcono} aria-hidden />
            {Math.round(r.probLluviaPct)} %
          </li>
        )}
        {v && (
          <li
            aria-label={`Viento del ${cardinalDe(v.dirGrados)}, ${Math.round(v.kmh)} km/h${v.rachaKmh != null ? `, rachas de ${Math.round(v.rachaKmh)}` : ""}`}
          >
            <Wind className={styles.hechoIcono} aria-hidden />
            {Math.round(v.kmh)} km/h {cardinalDe(v.dirGrados)}
            {v.rachaKmh != null && <span className={styles.hechoSuave}>· rachas {Math.round(v.rachaKmh)}</span>}
          </li>
        )}
      </ul>
    </section>
  );
}

/** El calor (WBGT) por horas para correr: solo sale si alguna hora pasa el umbral del aviso. */
function CalorDelDia({ calor }: { calor: NonNullable<DiaDeLaVista["calor"]> }) {
  return (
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
            <span aria-hidden className={styles.calorEtiqueta}>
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
  );
}
