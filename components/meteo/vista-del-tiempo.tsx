"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Columns3, Route } from "lucide-react";
import { toast } from "sonner";

import type { Localidad } from "@/lib/meteo/localidad";
import type { DiaDeLaVista } from "@/lib/meteo/vista-del-dia";
import type { VistaCompletaDelTiempo } from "@/lib/meteo/vista-del-tiempo";
import { cn } from "@/lib/utils";
import { VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { AyudaDeTermino } from "@/components/ayuda/ayuda-de-termino";

import { TiempoSinCargar } from "./aviso-del-tiempo";
import { CieloDeFondo, TARJETA } from "./cielo";
import { DetallesDelDia } from "./detalles-del-dia";
import { DiasDeLaSemana } from "./dias-de-la-semana";
import { InvitacionAlTiempo } from "./invitacion-al-tiempo";
import { PieDelTiempo } from "./pie-del-tiempo";
import { SelectorDeSitios } from "./selector-de-sitios";
import { abrirSitio, guardarSitio, hacerPrincipal, quitarSitio } from "./sitios-actions";
import { TiraDeHoras } from "./tira-de-horas";
import styles from "./vista-del-tiempo.module.css";

/**
 * LA VISTA «EL TIEMPO» (`/tiempo/[fecha]`), en el cliente, con el estilo de una
 * app del tiempo (encargo 6, 2-nov-2026). Llega con los SIETE días ya
 * masticados de un sitio (`leerLaVistaDelTiempo`), así que:
 *
 *   · cambiar de DÍA no vuelve al servidor: se elige otro de la lista y la
 *     URL pasa a `/tiempo/<fecha>` con `history.replaceState` (ni se remonta
 *     la pantalla ni se pierde el desplazamiento);
 *   · cambiar de SITIO pide la vista de ese sitio a la action `abrirSitio`
 *     (UNA petición de 7 días) sin salir de la pantalla: lo de ahora se
 *     atenúa mientras llega y la URL pasa a `?sitio=<id>` (o `buscado`). Las
 *     coordenadas nunca van en la URL;
 *   · guardar, hacer principal y quitar van por sus actions y después se
 *     vuelve a abrir el sitio que toca.
 *
 * Lo que se ve, de arriba abajo, sobre el cielo del día (`CieloDeFondo`):
 * «‹ Hoy», «Mis rutas» y «Comparar»; la cabecera grande (el sitio, que abre la lista de
 * sitios y el buscador; la temperatura; el cielo en palabras; máxima y
 * mínima); la ficha de cada sesión al aire libre con su mejor hora y, en
 * carrera, el consejo de ritmo; la tira de las próximas horas; los siete días
 * en lista; las fichas de detalle (viento, lluvia, sol y calor si lo hay); y el
 * pie. Desde 900 px, los días y las fichas van en dos columnas.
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
  const fechaElegida = useRef(fechaInicial);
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

  // Mientras corre una action, la URL es la del servidor (`sinRemontar`): cambiarla
  // ahí haría que la revalidación de la action pidiera OTRA página y la pantalla
  // se remontara. El día elegido se guarda y la URL se pone al terminar (`abrir`).
  const elegirDia = (f: string) => {
    setFecha(f);
    fechaElegida.current = f;
    if (!ocupado) cambiarUrl(f, consultaDe(vista));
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
      if (v.estado !== "sin-sitios") cambiarUrl(fechaElegida.current, consultaDe(v));
      despues?.();
    });
  };

  const viendo = vista.viendo;
  const alGuardar = () =>
    empezar(async () => {
      if (viendo.origen !== "buscado" || !viendo.punto) return;
      const punto = viendo.punto;
      const r = await sinRemontar(() => guardarSitio({ nombre: viendo.nombre, lat: punto.lat, lon: punto.lon }));
      if (r.ok) abrir({ sitio: r.id }, () => toast.success(`Guardado: ${r.nombre}`));
      else setError(r.motivo);
    });
  const alHacerPrincipal = () =>
    empezar(async () => {
      if (!viendo.id) return;
      const id = viendo.id;
      const r = await sinRemontar(() => hacerPrincipal({ id }));
      if (r.ok) abrir({ sitio: viendo.id }, () => toast.success(`Principal: ${viendo.nombre}`));
      else setError(r.motivo);
    });
  const alQuitar = () =>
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
    });

  const dia = vista.estado === "ok" ? (vista.dias.find((d) => d.fecha === fecha) ?? vista.dias[0]) : null;
  const conSesion = new Set(vista.estado === "ok" ? vista.dias.filter((d) => d.sesiones.length > 0).map((d) => d.fecha) : []);

  return (
    <CieloDeFondo cielo={dia?.cielo ?? null}>
      <div className={styles.barra}>
        <Link href="/" transitionTypes={VOLVER} className={cn("pulsable", styles.volver)}>
          <Icon name="atras" className="size-5" aria-hidden />
          Hoy
        </Link>
        <div className={styles.barraAcciones}>
          {/* «Mis rutas» (18-nov-2026): el tiempo por el camino de sus rutas, ese mismo día. */}
          <Link href={`/rutas?dia=${fecha}`} className={cn("pulsable vidrio-pastilla", styles.boton)}>
            <Route className={styles.botonIcono} aria-hidden />
            Mis rutas
          </Link>
          <Link href={`/tiempo/comparar/${fecha}`} className={cn("pulsable vidrio-pastilla", styles.boton)}>
            <Columns3 className={styles.botonIcono} aria-hidden />
            Comparar
          </Link>
        </div>
      </div>

      <header className={styles.cabecera}>
        <SelectorDeSitios
          fecha={fecha}
          sitios={vista.sitios}
          viendo={viendo}
          dispositivo={vista.dispositivo}
          hayHueco={vista.hayHueco}
          ocupado={ocupado}
          alAbrir={abrir}
          alGuardar={alGuardar}
          alHacerPrincipal={alHacerPrincipal}
          alQuitar={alQuitar}
        />
        {dia && <Grande dia={dia} esHoy={dia.fecha === (vista.estado === "ok" ? vista.hoy : "")} />}
      </header>

      {error && (
        <p role="alert" className={cn(styles.error, styles.errorVista)}>
          {error}
        </p>
      )}

      <div className={cn(styles.contenido, ocupado && styles.cargando)} aria-busy={ocupado || undefined}>
        {vista.estado === "error" || !dia ? (
          <>
            <TiempoSinCargar />
            <PieDelTiempo sitio={vista.textoDelSitio} atribucion={atribucion} className={styles.pie} />
          </>
        ) : (
          <>
            {dia.sesiones.length > 0 && (
              <ul className={styles.sesiones} aria-label="Tus sesiones al aire libre">
                {dia.sesiones.map((s) => (
                  <li key={s.titulo} className={cn(TARJETA, styles.sesion)} data-estado={s.mejor.estado}>
                    <CalendarClock className={styles.sesionIcono} aria-hidden />
                    <div className={styles.sesionTexto}>
                      <p className={styles.sesionTitulo}>
                        {s.titulo}
                        <span className={styles.sesionMejor}>
                          <span aria-hidden> · </span>
                          <span className="sr-only">: </span>
                          {s.mejor.detalle}
                        </span>
                      </p>
                      {s.consejo && <p className={styles.sesionConsejo}>{s.consejo}</p>}
                    </div>
                    {/* Qué es «mejor de X a Y» y de dónde sale (glosario). A la derecha
                        de la fila, con su diana de 44: dentro de la frase se quedaba
                        sola en otra línea (T-07). */}
                    <AyudaDeTermino termino="mejor-hora" className={styles.sesionAyuda} />
                  </li>
                ))}
              </ul>
            )}

            <section className={cn(TARJETA, "concentrica", styles.bloque)} aria-labelledby="tiempo-horas">
              <h2 id="tiempo-horas" className={cn("rotulo", styles.bloqueTitulo)}>
                {dia.fecha === vista.hoy ? "Próximas horas" : "Hora a hora"}
                <span className={styles.bloqueLectura}>{dia.lectura}</span>
              </h2>
              {/* Con clave: al cambiar de día o de sitio la tira vuelve a su principio. */}
              <TiraDeHoras key={`${dia.fecha}-${viendo.id ?? viendo.nombre}`} elementos={dia.tira} titulo={dia.titulo} />
            </section>

            <div className={styles.rejilla}>
              <section className={cn(TARJETA, "concentrica", styles.bloque)} aria-labelledby="tiempo-dias">
                <h2 id="tiempo-dias" className={cn("rotulo", styles.bloqueTitulo)}>
                  7 días
                </h2>
                <DiasDeLaSemana
                  dias={vista.dias.map((d) => ({ resumen: d.resumen, ahoraC: d.ahora?.temperaturaC ?? null }))}
                  hoy={vista.hoy}
                  conSesion={conSesion}
                  seleccionado={dia.fecha}
                  consulta={consultaDe(vista)}
                  alElegir={elegirDia}
                />
              </section>
              <DetallesDelDia dia={dia} esHoy={dia.fecha === vista.hoy} />
            </div>

            <PieDelTiempo sitio={vista.textoDelSitio} atribucion={atribucion} className={styles.pie} />
          </>
        )}
      </div>
    </CieloDeFondo>
  );
}

/** La temperatura grande, el cielo en palabras y la máxima y la mínima (otro día: su nombre encima). */
function Grande({ dia, esHoy }: { dia: DiaDeLaVista; esHoy: boolean }) {
  const r = dia.resumen;
  const grande = Math.round(dia.ahora ? dia.ahora.temperaturaC : r.maxC);
  return (
    <div className={styles.grande}>
      {!esHoy && <p className={styles.cuando}>{dia.titulo}</p>}
      <p className={styles.grados}>
        <span className="sr-only">{dia.ahora ? `Ahora ${grande} grados` : `Máxima ${grande} grados`}</span>
        <span aria-hidden>{grande}°</span>
      </p>
      {dia.estado && <p className={styles.estado}>{dia.estado}</p>}
      <p className={styles.extremos}>
        Máx. {Math.round(r.maxC)}° <span aria-hidden>·</span> Mín. {Math.round(r.minC)}°
      </p>
    </div>
  );
}
