"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Download, House, MapPin } from "lucide-react";
import { toast } from "sonner";

import { prepararDondeHacerlo, type RespuestaDondeHacerlo } from "@/app/(app)/donde-hacerlo/acciones";
import { CambioDeContenido } from "@/components/layout/transiciones";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";
import { PerfilDelSegmento } from "@/components/segmentos/perfil-y-tendencia";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { Button } from "@/components/ui/button";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import type { Punto as Tupla } from "@/lib/actividades/traza";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import { CLAVE_DE_LA_CASA, escribirCasa, leerCasaGuardada, redondearCasa } from "@/lib/donde-hacerlo/casa";
import { gpxDeDondeHacerlo } from "@/lib/donde-hacerlo/gpx";
import { unirTrozos } from "@/lib/donde-hacerlo/linea";
import { tieneSeries } from "@/lib/donde-hacerlo/sesion";
import type { Punto } from "@/lib/geo";
import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, unirCajas, type CajaDelMapa } from "@/lib/mapa/geometria";
import { ficheroGpx } from "@/lib/rutas/trazar";

import styles from "./donde-hacerlo.module.css";

/**
 * «DÓNDE HACERLO» — el botón de una sesión con series (en Hoy, en el detalle
 * del día y su sesión) y su hoja: el sitio que encaja con la serie y la ruta
 * entera desde la salida, con el calentamiento hasta el sitio, la serie con sus
 * vueltas y la vuelta a la calma hasta casa. Lo calcula `prepararDondeHacerlo`.
 *
 * LA SALIDA, en este orden: la casa guardada EN ESTE DISPOSITIVO (ya
 * redondeada a ~100 m; no sale de él más que para pedir la ruta), o el sitio
 * principal del tiempo, que pone el servidor. «Dónde estoy» usa la ubicación
 * del navegador y tocar el mapa pone la salida ahí; las dos se redondean antes
 * de salir del teléfono, y «Guardar como casa» las deja para la próxima vez.
 *
 * ESTILO del rediseño: la hoja es el material con blur (`Sheet`), el resumen
 * cambia con un fundido cruzado al elegir otro sitio (`CambioDeContenido`) y
 * nada más se mueve. El GPX se hace en el navegador con lo que ya se ve.
 */
export type SesionConDonde = Pick<AthleteAssignment, "id" | "scheduled_date" | "discipline_code" | "structure" | "status" | "title">;

export function BotonDondeHacerlo({ sesion, className }: { sesion: SesionConDonde; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  if (!tieneSeries(sesion)) return null;
  return (
    <>
      <button type="button" className={`pulsable ${className ?? styles.boton}`} onClick={() => setAbierta(true)} aria-haspopup="dialog">
        <span className={styles.botonIcono} aria-hidden>
          <MapPin className="size-4" strokeWidth={1.75} />
        </span>
        Dónde hacerlo
        <ChevronRight className={styles.botonFlecha} strokeWidth={1.75} aria-hidden />
      </button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} label="Dónde hacerlo">
        {abierta ? <HojaDondeHacerlo sesion={sesion} /> : null}
      </Sheet>
    </>
  );
}

type Modo = "casa" | "aqui" | "mapa";
type Ok = Extract<RespuestaDondeHacerlo, { estado: "ok" }>;

/** Logroño y alrededores: donde se abre el mapa sin salida (donde entrenan los atletas de hoy). */
const LA_RIOJA: CajaDelMapa = [
  [-2.75, 42.25],
  [-2.15, 42.52],
];
const ESPERA_CALCULANDO_MS = 6_000;
const INTENTOS_CALCULANDO = 10;

const tupla = (p: Punto): Tupla => [p.lat, p.lon];
const km = (m: number) => `${(Math.round(m / 100) / 10).toLocaleString("es-ES")}\u00a0km`;

function leerCasa(): Punto | null {
  try {
    return leerCasaGuardada(window.localStorage.getItem(CLAVE_DE_LA_CASA));
  } catch {
    return null;
  }
}

function HojaDondeHacerlo({ sesion }: { sesion: SesionConDonde }) {
  const [modo, setModo] = useState<Modo>("casa");
  const [salida, setSalida] = useState<Punto | null>(() => leerCasa());
  const [sitioId, setSitioId] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState<RespuestaDondeHacerlo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [intentos, setIntentos] = useState(0);
  const ultima = useRef("");

  const pedir = useCallback(
    async (s: Punto | null, sitio: string | null) => {
      const clave = `${s?.lat},${s?.lon}|${sitio}|${Date.now()}`;
      ultima.current = clave;
      setCargando(true);
      try {
        const r = await prepararDondeHacerlo({ asignacionId: sesion.id, fecha: sesion.scheduled_date, salida: s ? redondearCasa(s) : null, sitioId: sitio });
        if (ultima.current !== clave) return;
        setRespuesta(r);
      } catch {
        if (ultima.current === clave) setRespuesta({ estado: "error", motivo: "No se ha podido calcular. Revisa la conexión." });
      } finally {
        if (ultima.current === clave) setCargando(false);
      }
    },
    [sesion.id, sesion.scheduled_date],
  );

  useEffect(() => {
    // Al abrir y cada vez que cambia la salida o el sitio. `pedir` solo cambia el estado al responder.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void pedir(salida, sitioId);
  }, [pedir, salida, sitioId]);

  // La zona se está calculando por primera vez: se pregunta otra vez, unas pocas.
  const calculando = respuesta && (respuesta.estado === "ok" || respuesta.estado === "sin-sitio") && respuesta.calculando;
  useEffect(() => {
    if (!calculando || intentos >= INTENTOS_CALCULANDO) return;
    const t = setTimeout(() => {
      setIntentos((n) => n + 1);
      void pedir(salida, sitioId);
    }, ESPERA_CALCULANDO_MS);
    return () => clearTimeout(t);
  }, [calculando, intentos, pedir, salida, sitioId]);

  const ok: Ok | null = respuesta?.estado === "ok" ? respuesta : null;
  const salidaVista = respuesta && "salida" in respuesta ? respuesta.salida : salida;

  const cambiarSalida = (p: Punto, m: Modo) => {
    setModo(m);
    setSitioId(null);
    setAviso(null);
    setIntentos(0);
    setSalida(redondearCasa(p));
  };

  const dondeEstoy = () => {
    if (!("geolocation" in navigator)) {
      toast.error("No se puede usar tu ubicación", { description: "Este navegador no sabe dónde estás. Toca el mapa donde sales." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => cambiarSalida({ lat: coords.latitude, lon: coords.longitude }, "aqui"),
      () => toast.error("No se ha podido saber dónde estás", { description: "Revisa el permiso de ubicación o toca el mapa donde sales." }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const volverACasa = () => {
    setModo("casa");
    setSitioId(null);
    setAviso(null);
    setIntentos(0);
    setSalida(leerCasa());
  };

  const guardarCasa = () => {
    if (!salidaVista) return;
    try {
      window.localStorage.setItem(CLAVE_DE_LA_CASA, escribirCasa(salidaVista));
      setModo("casa");
      setAviso(null);
      toast.success("Guardada como casa", { description: "Solo en este dispositivo." });
    } catch {
      toast.error("No se ha podido guardar la casa", { description: "Este dispositivo no deja guardarla." });
    }
  };

  const capas = useMemo<CapaDelMapa[]>(() => {
    const lista: CapaDelMapa[] = [];
    if (ok) {
      for (const s of ok.sitios) {
        if (s.id === ok.elegido) continue;
        lista.push({ tipo: "linea", id: `otro-${s.id}`, datos: lineaDelMapa(s.linea.map(tupla)), color: "var(--color-fg-muted)", ancho: 6, opacidad: 0.45 });
      }
      lista.push({ tipo: "linea", id: "calentamiento", datos: lineaDelMapa(ok.calentamiento.puntos.map(tupla)), color: "var(--color-laton)", ancho: 4, funda: "var(--color-surface)" });
      lista.push({ tipo: "linea", id: "vuelta", datos: lineaDelMapa(ok.vuelta.puntos.map(tupla)), color: "var(--color-fg-muted)", ancho: 4, funda: "var(--color-surface)", opacidad: 0.85 });
      lista.push({ tipo: "linea", id: "serie", datos: lineaDelMapa(ok.serie.puntos.map(tupla)), color: "var(--color-brand)", ancho: 6, funda: "var(--color-surface)" });
      const inicio = ok.serie.puntos[0];
      if (inicio) lista.push({ tipo: "puntos", id: "inicio", datos: coleccionDelMapa([puntoDelMapa(tupla(inicio))]), color: "var(--color-brand)", borde: "var(--color-surface)", radio: 6, anchoBorde: 2 });
    }
    if (salidaVista) lista.push({ tipo: "puntos", id: "salida", datos: puntoDelMapa(tupla(salidaVista)), color: "var(--color-laton)", borde: "var(--color-surface)", radio: 8, anchoBorde: 3 });
    return lista;
  }, [ok, salidaVista]);

  const encuadre = useMemo<CajaDelMapa>(() => {
    if (ok) {
      const caja = unirCajas([cajaDe(ok.calentamiento.puntos.map(tupla)), cajaDe(ok.serie.puntos.map(tupla)), cajaDe(ok.vuelta.puntos.map(tupla))]);
      if (caja) return caja;
    }
    if (salidaVista) {
      const d = 0.02;
      return [
        [salidaVista.lon - d, salidaVista.lat - d],
        [salidaVista.lon + d, salidaVista.lat + d],
      ];
    }
    return LA_RIOJA;
  }, [ok, salidaVista]);

  const todo = useMemo(() => (ok ? unirTrozos([ok.calentamiento.puntos, ok.serie.puntos, ok.vuelta.puntos]) : []), [ok]);
  const conAltura = todo.length > 1 && todo.every((p) => p.ele != null);

  const bajarGpx = () => {
    if (!ok) return;
    const nombre = `${sesion.title || "Series"} · ${ok.etiqueta}`;
    const blob = new Blob([gpxDeDondeHacerlo(nombre, { calentamiento: ok.calentamiento.puntos, serie: ok.serie.puntos, vuelta: ok.vuelta.puntos })], { type: "application/gpx+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ficheroGpx(nombre);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const etiqueta = respuesta && "etiqueta" in respuesta ? respuesta.etiqueta : null;
  const elegirModo = (m: Modo) => {
    if (m === "casa") volverACasa();
    else if (m === "aqui") dondeEstoy();
    else {
      setModo("mapa");
      setAviso("Toca el mapa donde sales.");
    }
  };

  return (
    <div className={styles.hoja}>
      <header className={styles.cabecera}>
        {etiqueta ? <span className={styles.ceja}>{etiqueta}</span> : null}
        <SheetTitulo>Dónde hacerlo</SheetTitulo>
        <SheetDescripcion>El sitio para tus series y la ruta entera: calientas hasta allí, haces la serie y vuelves a casa.</SheetDescripcion>
      </header>

      <SelectorSegmentado
        etiqueta="Desde dónde sales"
        valor={modo}
        onCambio={elegirModo}
        opciones={[
          { id: "casa", etiqueta: "Casa" },
          { id: "aqui", etiqueta: "Dónde estoy" },
          { id: "mapa", etiqueta: "En el mapa" },
        ]}
      />

      {/* El mapa en su bandeja (regla concéntrica): la bandeja es la caja, el mapa su interior. */}
      <div className={`concentrica ${styles.bandeja}`}>
        <div className={styles.lienzo} data-cargando={cargando || undefined}>
          <MapaBase
            encuadre={encuadre}
            capas={capas}
            estilo="calles"
            llenaLaPantalla
            conZoom
            con3d
            controles={Boton3d}
            margen={{ top: 52, right: 24, bottom: 24, left: 24 }}
            alTocarElSuelo={(p) => cambiarSalida(p, "mapa")}
            etiqueta="Mapa de la ruta: toca para salir desde otro sitio"
            className={styles.mapa}
          />
          <p className={`vidrio-pastilla ${styles.pastilla}`} aria-live="polite">
            {cargando ? "Trazando…" : ok ? `${km(ok.largoM)}${ok.subidaM > 0 ? ` · ${ok.subidaM.toLocaleString("es-ES")} m+` : ""}` : "Toca donde sales"}
          </p>
        </div>
        <ul className={styles.leyenda} aria-label="Leyenda del mapa">
          <li data-parte="calentamiento">
            <span className={styles.trazo} aria-hidden />1 · Calentamiento
          </li>
          <li data-parte="serie">
            <span className={styles.trazo} aria-hidden />2 · Serie
          </li>
          <li data-parte="vuelta">
            <span className={styles.trazo} aria-hidden />3 · Vuelta
          </li>
        </ul>
      </div>

      <div className={styles.lineaDeSalida}>
        <p className={styles.nota}>
          {aviso ?? "Toca el mapa para salir de otro sitio. La salida se redondea a unos 100 m y no se guarda fuera de este teléfono."}
        </p>
        {modo !== "casa" && salidaVista ? (
          <Button type="button" size="sm" variant="ghost" onClick={guardarCasa}>
            <House className="size-4" strokeWidth={1.75} aria-hidden />
            Guardar como casa
          </Button>
        ) : null}
      </div>

      {respuesta?.estado === "sin-salida" ? (
        <AvisoEnLinea tono="dato" role="note" titulo="¿Desde dónde sales?">
          Toca el mapa o usa «Dónde estoy».
        </AvisoEnLinea>
      ) : respuesta?.estado === "sin-sitio" ? (
        <AvisoEnLinea tono="dato" role="status" titulo="Sin sitio para las series">
          {respuesta.motivo}
        </AvisoEnLinea>
      ) : respuesta?.estado === "error" ? (
        <AvisoEnLinea
          tono="error"
          role="alert"
          titulo="No se ha podido trazar"
          accion={
            <Button type="button" size="sm" variant="ghost" onClick={() => void pedir(salida, sitioId)}>
              Reintentar
            </Button>
          }
        >
          {respuesta.motivo}
        </AvisoEnLinea>
      ) : null}

      {!ok && cargando ? <EsqueletoDelResumen /> : null}

      {ok ? (
        <>
          {ok.sitios.length > 1 ? (
            <section aria-labelledby="donde-sitios">
              <h3 id="donde-sitios" className={styles.rotulo}>
                Sitios que encajan
              </h3>
              <div className={styles.sitios} role="group" aria-labelledby="donde-sitios">
                {ok.sitios.map((s) => {
                  const elegido = s.id === ok.elegido;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={elegido}
                      className={`pulsable ${styles.sitio}`}
                      data-elegido={elegido || undefined}
                      onClick={() => setSitioId(s.id)}
                    >
                      <span className={styles.sitioCabeza}>
                        <span className={styles.sitioNombre}>{s.nombre ?? (s.fuente === "segmento" ? "Tu segmento" : "Tramo sin nombre")}</span>
                        <span className={styles.marca} aria-hidden>
                          {elegido ? <Check className="size-3.5" strokeWidth={2.25} /> : null}
                        </span>
                      </span>
                      <span className={styles.sitioTerreno}>{terrenoDe(s)}</span>
                      <span className={styles.sitioDato}>
                        {s.fuente === "segmento" ? "Tu segmento · " : ""}a ≈{km(s.caminoEstimadoM)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          <CambioDeContenido clave={ok.elegido} nombre="donde-hacerlo-resumen">
            <section className={styles.resumen} aria-label="La ruta">
              {/* Lo que pesa cada parte en la ruta, en una barra: la misma forma que los tramos de un encadenado. */}
              <div className={styles.reparto} aria-hidden>
                <span data-parte="calentamiento" style={{ flexGrow: Math.max(ok.calentamiento.largoM, 1) }} />
                <span data-parte="serie" style={{ flexGrow: Math.max(ok.serie.largoM, 1) }} />
                <span data-parte="vuelta" style={{ flexGrow: Math.max(ok.vuelta.largoM, 1) }} />
              </div>
              <ol className={styles.partes}>
                {(
                  [
                    ["calentamiento", "Calentamiento", ok.calentamiento],
                    ["serie", `La serie · ${ok.etiqueta}`, ok.serie],
                    ["vuelta", "Vuelta a la calma", ok.vuelta],
                  ] as const
                ).map(([clave, nombre, p], i) => (
                  <li key={clave} className={styles.parte} data-parte={clave}>
                    <span className={styles.numero} aria-hidden>
                      {i + 1}
                    </span>
                    <span className={styles.parteNombre}>{nombre}</span>
                    <span className={styles.parteCifra}>
                      {km(p.largoM)}
                      {p.subidaM > 0 ? <small> · {p.subidaM.toLocaleString("es-ES")}{"\u00a0"}m+</small> : null}
                    </span>
                    <span className={styles.parteTexto}>{clave === "serie" ? ok.serieTexto : p.texto}</span>
                  </li>
                ))}
              </ol>
              {conAltura ? (
                <figure className={styles.perfil}>
                  <figcaption className={styles.rotulo}>
                    Perfil · {km(ok.largoM)}
                    {ok.subidaM > 0 ? ` · ${ok.subidaM.toLocaleString("es-ES")} m+` : ""}
                  </figcaption>
                  <PerfilDelSegmento segmento={{ puntos: todo.map(tupla), alturas: todo.map((p) => p.ele as number) }} />
                </figure>
              ) : null}
              {ok.estimado ? <p className={styles.nota}>≈ Distancias estimadas con un ritmo o una velocidad típicos de la zona.</p> : null}
            </section>
          </CambioDeContenido>

          <div className={styles.exportar}>
            <Button type="button" variant="oro" size="lg" className={styles.gpx} disabled={cargando} onClick={bajarGpx}>
              GPX para el reloj
              <span className={styles.gpxIcono} aria-hidden>
                <Download className="size-4" strokeWidth={2} />
              </span>
            </Button>
            <p className={styles.nota}>Impórtalo en Garmin Connect, Coros, Suunto, Polar o Wahoo como recorrido. Lleva marcados el principio y el final de la serie.</p>
          </div>
        </>
      ) : null}

      <p className={styles.pie}>
        {"Rutas: "}
        <a href="https://brouter.de/" target="_blank" rel="noopener noreferrer">
          BRouter
        </a>
        {", "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          © OpenStreetMap
        </a>
      </p>
    </div>
  );
}

/** «Llano · 1,4 km», «Cuesta del 6 % · 600 m», «Circuito de 400 m». */
function terrenoDe(s: { largoM: number; cerrado: boolean; pendientePct: number }): string {
  const largo = s.largoM >= 1000 ? km(s.largoM) : `${Math.round(s.largoM / 10) * 10}\u00a0m`;
  if (s.cerrado) return `Circuito de ${largo}`;
  if (s.pendientePct >= 3) return `Cuesta del ${Math.round(s.pendientePct)} % · ${largo}`;
  return `Llano · ${largo}`;
}

/** Mientras se traza la primera vez: el hueco de los sitios y de las tres partes, para que nada salte al llegar. */
function EsqueletoDelResumen() {
  return (
    <div className={styles.esqueleto} aria-hidden>
      <span className={styles.esqueletoBarra} />
      {[0, 1, 2].map((i) => (
        <span key={i} className={styles.esqueletoFila} />
      ))}
    </div>
  );
}
