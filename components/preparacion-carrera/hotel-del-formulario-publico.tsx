"use client";

import { Info } from "lucide-react";
import { useId, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { CAMPO_HOTEL, CAMPO_TIEMPO, CAMPO_TRAMPA, MENSAJE_BUSQUEDA_FALLIDA, valorDelCampoDelHotel } from "@/lib/preparacion-carrera/formulario";
import { distanciaDesde, textoDeLaDistancia, type CandidatoDelHotel, type PuntoDeReferencia } from "@/lib/preparacion-carrera/hotel/candidatos";
import type { CandidatosDelHotel } from "@/lib/preparacion-carrera/hotel/geocodificar";
import { leerPuntoEscrito, type HotelDeLaRespuesta } from "@/lib/preparacion-carrera/hotel/respuesta";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import { cn } from "@/lib/utils";

import s from "./formulario-publico.module.css";
import { MapaDelHotel } from "./mapa-del-hotel";

/** El campo de la búsqueda en el POST de «Buscar» (`buscar-hotel-publico.ts`; no se importa: es de servidor). */
const CAMPO_BUSCAR_HOTEL = "buscar_hotel";

/** Lo que se avisa JUNTO al botón, en el momento de buscar (VALIDACION-DATOS.md §13.8; texto del dueño, 1-dic). */
export const AVISO_JUNTO_A_BUSCAR = "Se busca en OpenStreetMap desde nuestro servidor, sin nada tuyo; no guardo lo que escribas.";

/** Lo que se guarda del alojamiento (art. 13 RGPD: transparencia en el momento de recogerlo), plegado tras la «i». */
export const QUE_GUARDO_DEL_HOTEL = "Guardo solo este punto, aproximado (unos 100 m), con el resto de tu petición: ni el nombre ni la dirección.";

/**
 * (6-dic, el dueño) El aviso de privacidad del punto, COMPACTO: una línea con la «i»
 * («Qué guardo») y «Quitarlo»; el texto, plegado debajo. No se borra: es la
 * información en el momento de recoger el dato (art. 13 RGPD); se pliega.
 */
export function QueGuardoDelHotel({ onQuitar }: { onQuitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-x-4">
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls={id}
          onClick={() => setAbierto((a) => !a)}
          className="inline-flex min-h-11 items-center gap-1.5 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] underline-offset-4 hover:underline"
        >
          <Info aria-hidden="true" className="size-4 flex-none" />
          Qué guardo de tu alojamiento
        </button>
        <button type="button" className="min-h-11 text-[length:var(--fs-4)] font-semibold underline underline-offset-4" onClick={onQuitar}>
          Quitarlo
        </button>
      </div>
      <p id={id} hidden={!abierto} className={s.nota}>
        {QUE_GUARDO_DEL_HOTEL}
      </p>
    </div>
  );
}

/**
 * «DÓNDE DUERMES LA NOCHE ANTES», INTERACTIVO (1-dic-2026, nota del dueño), dentro del
 * formulario público (`formulario-publico.tsx`, plegado y opcional):
 *   1. escribe el nombre o la calle y pulsa «Buscar» (o Intro): SOLO entonces el
 *      servidor pregunta a Nominatim (`buscarHotelPublico`, con la barrera, el tope
 *      por IP y BotID; nunca mientras escribe: su política prohíbe autocompletar), y
 *      vuelven hasta cinco sitios con la distancia a la salida;
 *   2. toca el suyo: la lista se OLVIDA y el campo se vacía (lo escrito no tiene
 *      `name`: nunca viaja con la petición);
 *   3. lo confirma y lo ajusta en el mapa PROPIO de la carrera (`MapaDelHotel`, sin
 *      teselas de terceros; se pide una vez a nuestro servidor, `planosDelHotelPublico`).
 * Pegar un punto o un enlace de Google Maps u OpenStreetMap lo lee AQUÍ
 * (`leerPuntoEscrito`), sin preguntar a nadie. Al enviar va SOLO el punto redondeado,
 * en el campo oculto `CAMPO_HOTEL`. Voz de Borja en primera persona.
 */
export function HotelDelFormularioPublico({
  clave,
  buscar,
  planos: pedirPlanos,
  referencia,
}: {
  clave: string;
  buscar: (f: FormData) => Promise<CandidatosDelHotel>;
  /** El mapita: con la misma barrera que `buscar` (la clave, la hora firmada y el campo trampa del formulario). */
  planos: (f: FormData) => Promise<PlanoParaPintar[]>;
  /** Desde dónde se mide «a X m de la salida» (`desdeDondeSeMide`). */
  referencia: PuntoDeReferencia | null;
}) {
  const [texto, setTexto] = useState("");
  const [candidatos, setCandidatos] = useState<CandidatoDelHotel[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [punto, setPunto] = useState<HotelDeLaRespuesta | null>(null);
  /** Cambia al elegir otro sitio: el mapa vuelve a encuadrarse. */
  const [eleccion, setEleccion] = useState(0);
  /** `null`: aún no pedidos; `"cargando"`: pedidos. Se piden una vez, al elegir el primer sitio. */
  const [planos, setPlanos] = useState<PlanoParaPintar[] | "cargando" | null>(null);
  const [buscando, empezar] = useTransition();
  const caja = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);

  /** La clave y la barrera del formulario (hora firmada y campo trampa): las piden «Buscar» y el mapita. */
  const conLaBarrera = () => {
    const formulario = caja.current?.closest("form");
    const f = new FormData();
    f.set("clave", clave);
    f.set(CAMPO_TIEMPO, String((formulario?.elements.namedItem(CAMPO_TIEMPO) as HTMLInputElement | null)?.value ?? ""));
    f.set(CAMPO_TRAMPA, String((formulario?.elements.namedItem(CAMPO_TRAMPA) as HTMLInputElement | null)?.value ?? ""));
    return f;
  };

  const elegir = (p: HotelDeLaRespuesta) => {
    setPunto(p);
    setEleccion((n) => n + 1);
    // Lo escrito y la lista se olvidan al elegir.
    setCandidatos(null);
    setTexto("");
    setError(null);
    if (planos === null) {
      setPlanos("cargando");
      pedirPlanos(conLaBarrera())
        .then(setPlanos)
        .catch(() => setPlanos([]));
    }
  };

  const lanzar = () => {
    const t = texto.replace(/\s+/g, " ").trim();
    setError(null);
    const pegado = leerPuntoEscrito(t);
    if (pegado) return elegir(pegado);
    if (t.length < 3) return setError("Escribe el nombre del alojamiento o la calle y el número (sin piso ni puerta).");
    const f = conLaBarrera();
    f.set(CAMPO_BUSCAR_HOTEL, t);
    empezar(async () => {
      try {
        const r = await buscar(f);
        if (!r.ok) {
          setCandidatos(null);
          setError(r.error);
          return;
        }
        setCandidatos(r.candidatos);
        requestAnimationFrame(() => lista.current?.querySelector("button")?.focus());
      } catch {
        setError(MENSAJE_BUSQUEDA_FALLIDA);
      }
    });
  };

  return (
    <div ref={caja} className="grid gap-3">
      <div className="grid gap-1.5">
        <label htmlFor="pp-hotel" className={etiquetaClassName}>
          Nombre del alojamiento, calle y número (sin piso ni puerta) o enlace del mapa
        </label>
        <div className="flex gap-2">
          {/* Sin `name`: lo escrito NUNCA viaja con la petición. */}
          <input
            id="pp-hotel"
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={200}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onPaste={(e) => {
              // Un punto o un enlace de un mapa pegado: se lee aquí, sin preguntar a nadie.
              const p = leerPuntoEscrito(e.clipboardData.getData("text"));
              if (p) {
                e.preventDefault();
                elegir(p);
              }
            }}
            onKeyDown={(e) => {
              // Intro busca (como el botón); nunca envía el formulario.
              if (e.key === "Enter") {
                e.preventDefault();
                lanzar();
              }
            }}
            className={cn(inputClassName, "min-w-0 flex-1")}
            aria-describedby="pp-hotel-aviso"
          />
          <Button type="button" variant="outline" size="md" className="flex-none" onClick={lanzar} loading={buscando}>
            Buscar
          </Button>
        </div>
        <p id="pp-hotel-aviso" className={s.nota}>
          {AVISO_JUNTO_A_BUSCAR}
        </p>
      </div>

      {error ? (
        <p role="alert" className={s.error}>
          {error}
        </p>
      ) : null}

      {candidatos ? (
        <div className="grid gap-2">
          <p className={s.aviso} role="status">
            {candidatos.length === 1 ? "He encontrado esto. Tócalo si es el tuyo:" : `He encontrado ${candidatos.length} sitios. Toca el tuyo:`}
          </p>
          <ul ref={lista} className="grid gap-2" aria-label="Sitios encontrados">
            {candidatos.map((c) => (
              <li key={`${c.nombre}-${c.punto.lat}-${c.punto.lon}`}>
                <button
                  type="button"
                  onClick={() => elegir(c.punto)}
                  className="grid min-h-12 w-full gap-0.5 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3.5 py-2.5 text-left transition-colors hover:border-[color:var(--color-fg-subtle)] focus-visible:border-[color:var(--color-fg)]"
                >
                  <span className="text-[length:var(--fs-4-5)] font-semibold leading-snug text-[color:var(--color-fg)]">{c.nombre}</span>
                  {c.distancia_m !== null ? <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">{textoDeLaDistancia(c.distancia_m, referencia?.de)}</span> : null}
                </button>
              </li>
            ))}
          </ul>
          <p className={s.nota}>¿No está? Prueba con la calle y el número, o pega el enlace del mapa de tu reserva.</p>
        </div>
      ) : null}

      {punto ? (
        <div className="grid gap-2">
          {planos === "cargando" ? (
            <p className={s.nota} role="status">
              Cargando el mapa de la carrera…
            </p>
          ) : planos && planos.length > 0 ? (
            <MapaDelHotel key={eleccion} planos={planos} punto={punto} onCambiar={setPunto} referencia={referencia} ayuda="Si no lo he puesto justo, toca el mapa o arrastra el punto." />
          ) : (
            <p className={s.aviso} role="status">
              Tu alojamiento, apuntado
              {referencia ? `: ${textoDeLaDistancia(distanciaDesde(referencia, punto) ?? 0, referencia.de)}.` : "."}
            </p>
          )}
          <QueGuardoDelHotel onQuitar={() => setPunto(null)} />
        </div>
      ) : null}

      <input type="hidden" name={CAMPO_HOTEL} value={punto ? valorDelCampoDelHotel(punto) : ""} />
    </div>
  );
}

