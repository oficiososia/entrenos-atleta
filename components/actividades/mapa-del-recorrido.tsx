"use client";

/**
 * EL MAPA DEL RECORRIDO de una actividad: su traza (la polilínea simplificada
 * de `lib/actividades/traza.ts`) sobre el mapa de la app (`MapaBase`: MapLibre
 * con el dibujo de OpenFreeMap; la atribución la pinta él).
 *
 * Lo pinta el detalle de una actividad (`app/(app)/actividades/[id]/page.tsx`)
 * en su héroe, al pie de las cifras y fuera de las pestañas, y solo si hay
 * traza: una actividad sin GPS (rodillo, piscina) no deja hueco.
 *
 * DOS MODOS, según el puntero, decididos al montar:
 *  · Táctil (`pointer: coarse`): el mapa es una VISTA, sin gestos, para que el
 *    dedo que pasa por encima siga desplazando la pantalla. «Ampliar» abre el
 *    mismo mapa en una hoja con todo el gesto y el botón «3D».
 *  · Ratón: se arrastra en el sitio y lleva «3D»; la rueda sola NO hace zoom
 *    (es para bajar por la página): Ctrl + rueda o los botones.
 *
 * El color de la traza es el de la disciplina (`--discipline-*`), con una
 * funda clara para que se lea sobre las calles.
 *
 * OJO al maquetar: la hoja (`Sheet`) se ancla con `position: absolute` al
 * primer antecesor posicionado, que tiene que ser el shell. Por eso el
 * envoltorio de aquí NO lleva `relative`: solo el lienzo, que no la contiene.
 */
import { useMemo, useState, useSyncExternalStore } from "react";
import { Maximize2 } from "lucide-react";

import { decodificarPolilinea, type Punto } from "@/lib/actividades/traza";
import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa } from "@/lib/mapa/geometria";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import styles from "./mapa-del-recorrido.module.css";

const COLOR_DE_DISCIPLINA: Record<string, string> = {
  natacion: "var(--discipline-natacion)",
  ciclismo: "var(--discipline-ciclismo)",
  carrera: "var(--discipline-carrera)",
};

const CONSULTA_TACTIL = "(pointer: coarse)";

function suscribirPuntero(avisar: () => void) {
  const mq = window.matchMedia(CONSULTA_TACTIL);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}

/** ¿Puntero táctil? En el servidor se supone que sí: el modo quieto es el seguro. */
/** ¿La app está en oscuro? Lo decide `color-scheme` en `<html>` (`data-theme`, `globals.css`). */
function suscribirTema(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style", "class"] });
  return () => observador.disconnect();
}

function useTemaOscuro(): boolean {
  return useSyncExternalStore(
    suscribirTema,
    () => getComputedStyle(document.documentElement).colorScheme.trim() === "dark",
    () => false,
  );
}

/**
 * Un color de la app, resuelto con el tema de la PÁGINA. `MapaBase` resuelve
 * los suyos dentro del lienzo, que es siempre de esquema claro; sobre el
 * dibujo oscuro la traza y sus puntos tienen que ir con la rama oscura.
 */
function colorDelTema(valor: string): string {
  const sonda = document.createElement("span");
  sonda.style.color = valor;
  document.body.appendChild(sonda);
  const calculado = getComputedStyle(sonda).color;
  sonda.remove();
  return calculado;
}

function useEsTactil(): boolean {
  return useSyncExternalStore(
    suscribirPuntero,
    () => window.matchMedia(CONSULTA_TACTIL).matches,
    () => true,
  );
}

export function MapaDelRecorrido({
  traza,
  disciplina,
  className,
  marcador,
  etiquetas,
  alto,
}: {
  traza: string;
  /** `natacion`, `ciclismo`, `carrera` o `null` (la traza va en el color de marca). */
  disciplina: string | null;
  className?: string;
  /**
   * El punto que sigue al cursor de las gráficas (la ficha, 23-dic-2026):
   * `undefined` = este mapa no lleva marcador; `null` = lo lleva, pero ahora
   * no hay cursor. La capa existe siempre que se pase, y solo cambian sus datos.
   */
  marcador?: Punto | null;
  /** Pastillas sobre el mapa, arriba a la izquierda («38,6 km», «431 m+»). */
  etiquetas?: readonly string[];
  /** `ficha`: 200 px en el móvil, como la maqueta de la ficha. */
  alto?: "ficha";
}) {
  const puntos = useMemo(() => decodificarPolilinea(traza), [traza]);
  const encuadre = useMemo(() => cajaDe(puntos), [puntos]);
  // En oscuro, el dibujo oscuro del mismo proveedor (mismas teselas): un mapa claro deslumbra en la ficha oscura.
  const oscuro = useTemaOscuro();
  const estilo = oscuro ? "oscuro" : "calles";
  const capas = useMemo<CapaDelMapa[]>(() => {
    if (puntos.length < 2) return [];
    const c = (v: string) => (oscuro ? colorDelTema(v) : v);
    const color = c((disciplina && COLOR_DE_DISCIPLINA[disciplina]) || "var(--color-brand)");
    return [
      { tipo: "linea", id: "recorrido", datos: lineaDelMapa(puntos), color, ancho: 3.5, funda: c("var(--color-surface)") },
      {
        tipo: "puntos",
        id: "llegada",
        datos: coleccionDelMapa([puntoDelMapa(puntos[puntos.length - 1])]),
        color: c("var(--color-fg)"),
        borde: c("var(--color-surface)"),
        radio: 5,
      },
      { tipo: "puntos", id: "salida", datos: coleccionDelMapa([puntoDelMapa(puntos[0])]), color: c("var(--color-surface)"), borde: color, radio: 5 },
    ];
  }, [puntos, disciplina, oscuro]);
  // El marcador va en su propia lista para que mover el cursor no rehaga la traza.
  const conMarcador = marcador !== undefined;
  const capasConMarcador = useMemo<CapaDelMapa[]>(() => {
    if (!conMarcador || capas.length === 0) return capas;
    const c = (v: string) => (oscuro ? colorDelTema(v) : v);
    return [
      ...capas,
      {
        tipo: "puntos",
        id: "cursor",
        datos: coleccionDelMapa(marcador ? [puntoDelMapa(marcador)] : []),
        color: c("var(--color-fg)"),
        borde: c("var(--color-surface)"),
        radio: 6,
        anchoBorde: 2,
      },
    ];
  }, [capas, conMarcador, marcador, oscuro]);
  const tactil = useEsTactil();
  const [ampliado, setAmpliado] = useState(false);
  if (!encuadre || capas.length === 0) return null;
  return (
    <div className={className} data-testid="mapa-del-recorrido">
      <div className={cn(styles.lienzo, alto === "ficha" && styles.lienzoDeFicha)} data-oscuro={oscuro || undefined}>
        <MapaBase
          encuadre={encuadre}
          capas={capasConMarcador}
          estilo={estilo}
          interactivo={!tactil}
          con3d={!tactil}
          etiqueta="Mapa del recorrido"
          className={styles.mapa}
          controles={tactil ? undefined : Boton3d}
        />
        {etiquetas && etiquetas.length > 0 ? (
          <ul className={styles.etiquetas} aria-label="Resumen del recorrido">
            {etiquetas.map((e) => (
              <li key={e} className="vidrio-pastilla">
                {e}
              </li>
            ))}
          </ul>
        ) : null}
        {tactil && (
          <button type="button" onClick={() => setAmpliado(true)} className={`vidrio-pastilla pulsable ${styles.ampliar}`}>
            <Maximize2 className="size-4" aria-hidden />
            Ampliar
          </button>
        )}
      </div>
      <Sheet open={ampliado} onClose={() => setAmpliado(false)} label="Mapa del recorrido" className={styles.hoja}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[color:var(--color-fg)]">Recorrido</h2>
          <button
            type="button"
            onClick={() => setAmpliado(false)}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full pulsable",
              "text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
            )}
            aria-label="Cerrar el mapa"
          >
            <Icon name="cerrar" className="size-5" aria-hidden />
          </button>
        </div>
        <div className={styles.lienzoAmpliado} data-oscuro={oscuro || undefined}>
          {ampliado && (
            <MapaBase
              encuadre={encuadre}
              capas={capas}
              estilo={estilo}
              llenaLaPantalla
              con3d
              etiqueta="Mapa del recorrido, ampliado"
              className={styles.mapa}
              controles={Boton3d}
            />
          )}
        </div>
      </Sheet>
    </div>
  );
}
