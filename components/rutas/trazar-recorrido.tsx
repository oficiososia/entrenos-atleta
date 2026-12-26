"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, LocateFixed, Repeat, Trash2, Undo2 } from "lucide-react";

import type { Punto } from "@/lib/actividades/traza";
import { distanciaHaversineM } from "@/lib/geo";
import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, unirCajas, type CajaDelMapa } from "@/lib/mapa/geometria";
import { kmDe, NOMBRE_MAX } from "@/lib/rutas/mis-rutas";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { nombrePropuesto, TRAZADO, type PuntoDePaso } from "@/lib/rutas/trazar";
import { guardarRecorrido, trazarRecorrido, type RecorridoTrazado } from "@/app/(app)/rutas/actions";
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import { CLASE_FILA, CLASE_PIE, GrupoDeAjustes, piezasDeFila as f, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";
import { PerfilDelSegmento } from "@/components/segmentos/perfil-y-tendencia";
import { Button } from "@/components/ui/button";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { cn } from "@/lib/utils";

import { descargarGpx } from "./descargar-gpx";
import estilosDelMapa from "./mapa-de-rutas.module.css";
import r from "./rutas-ajustes.module.css";
import { SeccionDeRutas } from "./seccion";
import styles from "./trazar-recorrido.module.css";

/**
 * TRAZAR UN RECORRIDO (`/rutas/trazar`): el atleta toca puntos en el mapa y el
 * recorrido sale por las carreteras (bici) o los caminos y aceras (carrera)
 * que existen, con BRouter en el servidor (`trazarRecorrido`). Puede partir de
 * un segmento o de una ruta guardada (`partida`: su línea se ve debajo y sus
 * puntos de paso ya están puestos) y alargarlo tocando más puntos.
 *
 * Se vuelve a trazar sola medio segundo después del último cambio; la
 * respuesta que llega tarde (de unos puntos que ya no son) se descarta. Con el
 * trazado: distancia, desnivel y perfil; «Guardar» lo lleva a «Mis rutas» (con
 * el tiempo por el camino, como las demás) y «GPX para el reloj» lo baja en el
 * navegador.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): el deporte en su selector
 * bajo un rótulo, el mapa en su marco liso (sin tarjeta de vidrio), las
 * herramientas debajo y, con el trazado, el perfil, el nombre en su fila y
 * «Guardar» al pie y en la barra de arriba. El interior del mapa no cambia.
 *
 * PRIVACIDAD: a BRouter van solo las coordenadas, desde el servidor. «Dónde
 * estoy» usa la ubicación del navegador solo para centrar el mapa: no sale del
 * teléfono. En la URL no va ninguna coordenada.
 */

/** La Rioja: donde se abre sin salidas ni partida (donde entrenan los atletas de hoy). */
const LA_RIOJA: CajaDelMapa = [
  [-2.75, 42.25],
  [-2.15, 42.52],
];
const ESPERA_MS = 500;
/** El `id` del `<form>`: lo necesita el «Guardar» de la barra. */
const FORMULARIO = "trazar-recorrido";
const MARGEN = { top: 64, right: 28, bottom: 20, left: 28 };

export interface PartidaDelTrazado {
  de: "segmento" | "ruta";
  nombre: string;
  /** La línea de la que se parte, para verla debajo. */
  linea: PuntoDePaso[];
  puntosDePaso: PuntoDePaso[];
}

const tupla = (p: PuntoDePaso): Punto => [p.lat, p.lon];

export function TrazarRecorrido({
  deporteInicial,
  partida,
  zona,
}: {
  deporteInicial: DeporteDeRuta;
  partida: PartidaDelTrazado | null;
  zona: CajaDelMapa | null;
}) {
  const router = useRouter();
  const [deporte, setDeporte] = useState<DeporteDeRuta>(deporteInicial);
  const [puntos, setPuntos] = useState<PuntoDePaso[]>(() => partida?.puntosDePaso ?? []);
  const [trazado, setTrazado] = useState<{ para: string; recorrido: RecorridoTrazado } | null>(null);
  const [error, setError] = useState<{ para: string; motivo: string } | null>(null);
  const [trazando, setTrazando] = useState(false);
  const [nombreEscrito, setNombreEscrito] = useState<string | null>(null);
  const [guardando, empezar] = useTransition();
  const [errorAlGuardar, setErrorAlGuardar] = useState<string | null>(null);
  const [encuadre, setEncuadre] = useState<CajaDelMapa>(() => {
    const dePartida = partida ? cajaDe(partida.linea.map(tupla)) : null;
    return dePartida ?? zona ?? LA_RIOJA;
  });

  // La clave de lo que se pide: el trazado y el error valen solo para los puntos y el deporte con que se pidieron.
  const clave = useMemo(() => `${deporte}|${puntos.map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join(";")}`, [deporte, puntos]);
  const ultimaPedida = useRef("");

  useEffect(() => {
    if (puntos.length < TRAZADO.minPuntos) return;
    const pedida = clave;
    const t = setTimeout(async () => {
      ultimaPedida.current = pedida;
      setTrazando(true);
      try {
        const r = await trazarRecorrido({ deporte, puntos });
        if (ultimaPedida.current !== pedida) return;
        if (r.ok) setTrazado({ para: pedida, recorrido: r.datos });
        else setError({ para: pedida, motivo: r.motivo });
      } catch {
        if (ultimaPedida.current === pedida) setError({ para: pedida, motivo: "No se ha podido trazar. Revisa la conexión." });
      } finally {
        if (ultimaPedida.current === pedida) setTrazando(false);
      }
    }, ESPERA_MS);
    return () => clearTimeout(t);
  }, [clave, deporte, puntos]);

  // Lo que se enseña: el último trazado bueno se queda a la vista mientras llega el nuevo (no parpadea).
  const recorrido = puntos.length >= TRAZADO.minPuntos ? (trazado?.recorrido ?? null) : null;
  const alDia = trazado?.para === clave;
  const motivo = error?.para === clave ? error.motivo : null;
  const nombre = nombreEscrito ?? (recorrido ? nombrePropuesto(recorrido.largoM, partida?.de === "segmento" ? partida.nombre : null) : "");

  const lineaTrazada = useMemo(() => (recorrido ? recorrido.puntos.map((p) => [p.lat, p.lon] as Punto) : null), [recorrido]);

  const capas = useMemo<CapaDelMapa[]>(() => {
    const lista: CapaDelMapa[] = [];
    if (partida) {
      lista.push({ tipo: "linea", id: "partida", datos: lineaDelMapa(partida.linea.map(tupla)), color: "var(--color-laton)", ancho: 7, opacidad: 0.55 });
    }
    if (lineaTrazada) {
      lista.push({ tipo: "linea", id: "trazado", datos: lineaDelMapa(lineaTrazada), color: "var(--color-brand)", ancho: 4, funda: "var(--color-surface)", opacidad: alDia ? 1 : 0.5 });
    }
    if (puntos.length > 0) {
      lista.push({
        tipo: "puntos",
        id: "puntos",
        datos: coleccionDelMapa(puntos.slice(1).map((p) => puntoDelMapa(tupla(p)))),
        color: "var(--color-brand)",
        borde: "var(--color-surface)",
        radio: 6,
        anchoBorde: 2,
      });
      lista.push({ tipo: "puntos", id: "salida", datos: puntoDelMapa(tupla(puntos[0])), color: "var(--color-laton)", borde: "var(--color-surface)", radio: 8, anchoBorde: 3 });
    }
    return lista;
  }, [partida, lineaTrazada, alDia, puntos]);

  const hayHueco = puntos.length < TRAZADO.maxPuntos;
  const anadir = (p: PuntoDePaso) => {
    if (!hayHueco) return;
    setPuntos((antes) => [...antes, { lat: Number(p.lat.toFixed(6)), lon: Number(p.lon.toFixed(6)) }]);
  };
  const cerrado = puntos.length >= 2 && distanciaHaversineM(puntos[0], puntos[puntos.length - 1]) < 30;

  const dondeEstoy = () => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const d = 0.02;
        setEncuadre([
          [coords.longitude - d, coords.latitude - d],
          [coords.longitude + d, coords.latitude + d],
        ]);
      },
      () => setErrorAlGuardar("No se ha podido saber dónde estás."),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const verTodo = () => {
    const caja = unirCajas([lineaTrazada ? cajaDe(lineaTrazada) : null, cajaDe(puntos.map(tupla))]);
    if (caja) setEncuadre(caja);
  };

  const guardar = () =>
    empezar(async () => {
      if (!recorrido || !alDia) return;
      setErrorAlGuardar(null);
      const r = await guardarRecorrido({ nombre: nombre.trim(), deporte, puntos: recorrido.puntos, puntosDePaso: puntos });
      if (r.ok) router.push(`/rutas/${r.datos.id}`, { transitionTypes: IR_AL_DETALLE });
      else setErrorAlGuardar(r.motivo);
    });

  const aviso =
    puntos.length === 0
      ? "Toca el mapa donde sales"
      : puntos.length === 1
        ? "Toca el siguiente punto"
        : trazando && !alDia
          ? "Trazando…"
          : recorrido
            ? `${kmDe(recorrido.largoM)}${recorrido.subidaM > 0 ? ` · ${recorrido.subidaM.toLocaleString("es-ES")} m+` : ""}`
            : null;

  const sinNombre = nombre.trim().length === 0;
  const sePuedeGuardar = !!recorrido && alDia && !sinNombre;

  return (
    <>
      <SeccionDeRutas id="trazar-deporte" titulo="Deporte">
        <SelectorSegmentado
          etiqueta="Deporte"
          opciones={[
            { id: "bici", etiqueta: "Bici · carretera" },
            { id: "carrera", etiqueta: "Carrera · caminos" },
          ]}
          valor={deporte}
          onCambio={setDeporte}
        />
      </SeccionDeRutas>

      <SeccionDeRutas id="trazar-mapa" ancha>
        <div className={r.pila}>
          <div className={`${estilosDelMapa.lienzoGrande} ${styles.lienzo}`}>
            <MapaBase
              encuadre={encuadre}
              capas={capas}
              estilo="calles"
              margen={MARGEN}
              llenaLaPantalla
              con3d
              conZoom
              alTocarElSuelo={anadir}
              etiqueta="Mapa para trazar el recorrido: toca para añadir puntos"
              className={estilosDelMapa.mapa}
              controles={Boton3d}
            />
            {aviso && (
              <p className={`vidrio-pastilla ${estilosDelMapa.cuenta} ${styles.aviso}`} aria-live="polite">
                {aviso}
              </p>
            )}
          </div>

          <div className={r.herramientas} role="toolbar" aria-label="Puntos del recorrido">
            <Button type="button" variant="outline" size="sm" disabled={puntos.length === 0} onClick={() => setPuntos((p) => p.slice(0, -1))}>
              <Undo2 className="size-4" aria-hidden />
              Deshacer
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={puntos.length < 2 || cerrado || !hayHueco} onClick={() => anadir(puntos[0])}>
              <Repeat className="size-4" aria-hidden />
              Volver a la salida
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={!lineaTrazada && puntos.length === 0} onClick={verTodo}>
              Ver todo
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={dondeEstoy}>
              <LocateFixed className="size-4" aria-hidden />
              Dónde estoy
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={puntos.length === 0}
              onClick={() => {
                setPuntos([]);
                setTrazado(null);
                setError(null);
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              Borrar
            </Button>
          </div>
          {!hayHueco && <p className={r.linea}>Como mucho {TRAZADO.maxPuntos} puntos.</p>}
          {motivo && (
            <p role="alert" className={r.linea} data-tono="error">
              {motivo}
            </p>
          )}
        </div>
      </SeccionDeRutas>

      {recorrido && lineaTrazada && (
        <form
          id={FORMULARIO}
          noValidate
          className={r.pieDeFormulario}
          onSubmit={(e) => {
            e.preventDefault();
            if (sePuedeGuardar && !guardando) guardar();
          }}
        >
          {recorrido.puntos.every((p) => p.ele != null) && (
            <SeccionDeRutas id="trazar-perfil" titulo="Perfil">
              <div className={r.marco}>
                <PerfilDelSegmento segmento={{ puntos: lineaTrazada, alturas: recorrido.puntos.map((p) => p.ele as number) }} />
              </div>
            </SeccionDeRutas>
          )}
          <GrupoDeAjustes id="trazar-guardar" titulo="Tu recorrido">
            <div className={k.fila}>
              <label htmlFor={`${FORMULARIO}-nombre`} className={cn(pf.etiqueta, "flex-none")}>
                Nombre
              </label>
              <input
                id={`${FORMULARIO}-nombre`}
                type="text"
                value={nombre}
                maxLength={NOMBRE_MAX}
                onChange={(e) => setNombreEscrito(e.target.value)}
                autoComplete="off"
                autoCapitalize="sentences"
                enterKeyHint="done"
                aria-invalid={sinNombre || undefined}
                aria-describedby={sinNombre ? `${FORMULARIO}-estado` : undefined}
                className={pf.campo}
              />
            </div>
            <button
              type="button"
              className={cn(CLASE_FILA, r.filaBoton)}
              data-color="noche"
              disabled={!alDia}
              onClick={() => descargarGpx(nombre, recorrido.puntos)}
            >
              <Download className={f.icono} aria-hidden />
              <span className={f.texto}>
                <span className={f.titulo}>GPX para el reloj</span>
              </span>
              <span className={f.accion}>Descargar</span>
            </button>
          </GrupoDeAjustes>
          <div className={pf.acciones}>
            <Button type="submit" variant="oro" size="lg" loading={guardando} disabled={!sePuedeGuardar}>
              Guardar en Mis rutas
            </Button>
            <p
              id={`${FORMULARIO}-estado`}
              className={pf.estado}
              data-tono={errorAlGuardar || sinNombre ? "error" : undefined}
              role={errorAlGuardar ? "alert" : undefined}
            >
              {errorAlGuardar ?? (sinNombre ? "Ponle un nombre al recorrido." : null)}
            </p>
          </div>
        </form>
      )}
      {!recorrido && errorAlGuardar && (
        <p role="alert" className={r.linea} data-tono="error">
          {errorAlGuardar}
        </p>
      )}
      <p className={cn(CLASE_PIE, r.pieDeFormulario)}>
        {"Rutas: "}
        <a href="https://brouter.de/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          BRouter
        </a>
        {", "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          © OpenStreetMap
        </a>
      </p>
      {recorrido && <GuardarEnLaBarra form={FORMULARIO} guardando={guardando} desactivado={!sePuedeGuardar} />}
    </>
  );
}
