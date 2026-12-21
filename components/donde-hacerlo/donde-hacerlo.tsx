"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, House, LocateFixed, MapPin } from "lucide-react";

import { prepararDondeHacerlo, type RespuestaDondeHacerlo } from "@/app/(app)/donde-hacerlo/acciones";
import { CambioDeContenido } from "@/components/layout/transiciones";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";
import { PerfilDelSegmento } from "@/components/segmentos/perfil-y-tendencia";
import { Button } from "@/components/ui/button";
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
      <Button type="button" variant="outline" size="sm" className={className ?? styles.boton} onClick={() => setAbierta(true)}>
        <MapPin className="size-4" aria-hidden />
        Dónde hacerlo
      </Button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} label="Dónde hacerlo">
        {abierta ? <HojaDondeHacerlo sesion={sesion} /> : null}
      </Sheet>
    </>
  );
}

type Modo = "casa" | "aqui" | "mapa";
type Ok = Extract<RespuestaDondeHacerlo, { estado: "ok" }>;

/** Logroño y alrededores: donde se abre el mapa sin salida (la app sale con Tritones Rioja). */
const LA_RIOJA: CajaDelMapa = [
  [-2.75, 42.25],
  [-2.15, 42.52],
];
const ESPERA_CALCULANDO_MS = 6_000;
const INTENTOS_CALCULANDO = 10;

const tupla = (p: Punto): Tupla => [p.lat, p.lon];
const km = (m: number) => `${(Math.round(m / 100) / 10).toLocaleString("es-ES")} km`;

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
    if (!("geolocation" in navigator)) return setAviso("Este navegador no sabe dónde estás.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => cambiarSalida({ lat: coords.latitude, lon: coords.longitude }, "aqui"),
      () => setAviso("No se ha podido saber dónde estás."),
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
      setAviso("Guardada como casa en este dispositivo.");
    } catch {
      setAviso("No se ha podido guardar en este dispositivo.");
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

  return (
    <div className={styles.hoja}>
      <SheetTitulo>Dónde hacerlo</SheetTitulo>
      <SheetDescripcion>{etiqueta ? `${etiqueta}: el sitio y la ruta desde tu salida.` : "El sitio para tus series y la ruta desde tu salida."}</SheetDescripcion>

      <div className={styles.salida} role="toolbar" aria-label="Desde dónde sales">
        <Button type="button" size="sm" variant={modo === "casa" ? "oro" : "outline"} onClick={volverACasa} aria-pressed={modo === "casa"}>
          <House className="size-4" aria-hidden />
          Casa
        </Button>
        <Button type="button" size="sm" variant={modo === "aqui" ? "oro" : "outline"} onClick={dondeEstoy} aria-pressed={modo === "aqui"}>
          <LocateFixed className="size-4" aria-hidden />
          Dónde estoy
        </Button>
        {modo !== "casa" && salidaVista ? (
          <Button type="button" size="sm" variant="ghost" onClick={guardarCasa}>
            Guardar como casa
          </Button>
        ) : null}
      </div>
      <p className={styles.nota}>Toca el mapa para salir de otro sitio. La salida se redondea a unos 100 m y no se guarda fuera de este teléfono.</p>

      <div className={styles.lienzo}>
        <MapaBase
          encuadre={encuadre}
          capas={capas}
          estilo="calles"
          llenaLaPantalla
          conZoom
          con3d
          controles={Boton3d}
          margen={{ top: 28, right: 24, bottom: 24, left: 24 }}
          alTocarElSuelo={(p) => cambiarSalida(p, "mapa")}
          etiqueta="Mapa de la ruta: toca para salir desde otro sitio"
          className={styles.mapa}
        />
        {cargando ? (
          <p className={`vidrio-pastilla ${styles.pastilla}`} aria-live="polite">
            Trazando…
          </p>
        ) : ok ? (
          <p className={`vidrio-pastilla ${styles.pastilla}`}>
            {km(ok.largoM)}
            {ok.subidaM > 0 ? ` · ${ok.subidaM.toLocaleString("es-ES")} m+` : ""}
          </p>
        ) : null}
      </div>
      {aviso ? (
        <p className={styles.nota} role="status">
          {aviso}
        </p>
      ) : null}

      {respuesta?.estado === "sin-salida" ? (
        <p className={styles.vacio}>¿Desde dónde sales? Toca el mapa o usa «Dónde estoy».</p>
      ) : respuesta?.estado === "sin-sitio" ? (
        <p className={styles.vacio} role="status">
          {respuesta.motivo}
        </p>
      ) : respuesta?.estado === "error" ? (
        <p className={styles.error} role="alert">
          {respuesta.motivo}
        </p>
      ) : null}

      {ok ? (
        <>
          {ok.sitios.length > 1 ? (
            <div className={styles.sitios} role="radiogroup" aria-label="Sitio">
              {ok.sitios.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={s.id === ok.elegido}
                  className={`pulsable ${styles.sitio}`}
                  data-elegido={s.id === ok.elegido || undefined}
                  onClick={() => setSitioId(s.id)}
                >
                  <span className={styles.sitioNombre}>{s.nombre ?? (s.fuente === "segmento" ? "Tu segmento" : "Tramo sin nombre")}</span>
                  <span className={styles.sitioDato}>
                    {s.fuente === "segmento" ? "Tu segmento · " : ""}
                    {km(s.largoM)}
                    {s.cerrado ? " de vuelta" : ""} · a ≈{km(s.caminoEstimadoM)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          <CambioDeContenido clave={ok.elegido} nombre="donde-hacerlo-resumen">
            <div className={styles.resumen}>
              <ol className={styles.partes}>
                <li className={styles.parte} data-parte="calentamiento">
                  <span className={styles.parteNombre}>Calentamiento</span>
                  <span className={styles.parteTexto}>{ok.calentamiento.texto}</span>
                  <span className={styles.parteCifra}>{km(ok.calentamiento.largoM)}</span>
                </li>
                <li className={styles.parte} data-parte="serie">
                  <span className={styles.parteNombre}>La serie · {ok.etiqueta}</span>
                  <span className={styles.parteTexto}>{ok.serieTexto}</span>
                  <span className={styles.parteCifra}>{km(ok.serie.largoM)}</span>
                </li>
                <li className={styles.parte} data-parte="vuelta">
                  <span className={styles.parteNombre}>Vuelta a la calma</span>
                  <span className={styles.parteTexto}>{ok.vuelta.texto}</span>
                  <span className={styles.parteCifra}>{km(ok.vuelta.largoM)}</span>
                </li>
              </ol>
              {conAltura ? <PerfilDelSegmento segmento={{ puntos: todo.map(tupla), alturas: todo.map((p) => p.ele as number) }} /> : null}
              {ok.estimado ? <p className={styles.nota}>≈ Distancias estimadas con un ritmo o una velocidad típicos de la zona.</p> : null}
            </div>
          </CambioDeContenido>

          <Button type="button" variant="oro" size="lg" className={styles.gpx} disabled={cargando} onClick={bajarGpx}>
            <Download className="size-5" aria-hidden />
            GPX para el reloj
          </Button>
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
