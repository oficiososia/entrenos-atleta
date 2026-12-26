"use client";

/**
 * hoja-de-la-cita.tsx — la HOJA de una cita del grupo (horario o quedada):
 * qué, cuándo, dónde, la nota, el tiempo a esa hora si es al aire libre (la
 * previsión de «El tiempo», `tiempoDeLaCita`, solo con las coordenadas de la
 * cita, nunca con la posición del atleta), «Cómo llegar» (un enlace al mapa,
 * sin guardar nada) y las próximas.
 */

import * as React from "react";
import { Clock, MapPin, MessageSquareText } from "lucide-react";

import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { buttonClassName } from "@/components/ui/button-clases";
import { tiempoDeLaCita } from "@/app/(app)/grupo/chat/actions";
import { duracionAlMinuto } from "@/lib/duracion";
import { cuandoCorto, fechaLarga, horaCorta, proximas, type Ocurrencia } from "@/lib/grupo-chat/agenda";
import type { Cita } from "@/lib/grupo-chat/contrato";
import type { FranjaHoraria } from "@/lib/meteo/prevision-del-dia";
import { REGLA_SECO_POR_DEFECTO } from "@/lib/meteo/ventanas-secas";

import styles from "./grupo-chat.module.css";

function horaFin(hora: string, minutos: number): string {
  const t = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) + minutos;
  return `${Math.floor(t / 60) % 24}:${String(t % 60).padStart(2, "0")}`;
}

function TiempoALaHora({ o }: { o: Ocurrencia }) {
  const [franjas, setFranjas] = React.useState<FranjaHoraria[] | null | "fallo">(null);
  const { cita } = o;
  React.useEffect(() => {
    let vivo = true;
    if (cita.lugarLat == null || cita.lugarLon == null) return;
    void tiempoDeLaCita({ lat: cita.lugarLat, lon: cita.lugarLon, fecha: o.fecha, hora: o.hora, duracionMin: cita.duracionMin }).then((r) => {
      if (vivo) setFranjas(r.ok ? r.franjas : "fallo");
    });
    return () => {
      vivo = false;
    };
  }, [cita.lugarLat, cita.lugarLon, cita.duracionMin, o.fecha, o.hora]);

  if (!cita.alAireLibre || cita.lugarLat == null) return null;
  return (
    <div className={styles.tiempo}>
      <div className={styles.tiempoTitulo}>
        <span>El tiempo a esa hora</span>
      </div>
      {franjas === null ? (
        <p className={styles.atribucion}>Cargando la previsión…</p>
      ) : franjas === "fallo" || franjas.length === 0 ? (
        <p className={styles.atribucion}>Sin previsión para ese día todavía.</p>
      ) : (
        <>
          <ul className={styles.horas}>
            {franjas.map((f) => {
              // Una hora «no seca» con la regla de «El tiempo» (`ventanas-secas.ts`).
              const moja = (f.probLluviaPct ?? 0) >= REGLA_SECO_POR_DEFECTO.probMaxPct || (f.lluviaMm ?? 0) >= REGLA_SECO_POR_DEFECTO.lluviaMaxMm;
              return (
                <li key={f.inicioUtc} data-moja={moja}>
                  <span>{f.horaLocal}:00</span>
                  <b>{Math.round(f.temperaturaC)}°</b>
                  <span className={moja ? styles.lluvia : undefined}>{moja && f.probLluviaPct != null ? `${Math.round(f.probLluviaPct)} %` : " "}</span>
                </li>
              );
            })}
          </ul>
          <p className={styles.atribucion}>Datos: Open-Meteo.com · CC BY 4.0</p>
        </>
      )}
    </div>
  );
}

export function HojaDeLaCita({
  ocurrencia,
  citas,
  hoy,
  ahora,
  onClose,
}: {
  ocurrencia: Ocurrencia | null;
  citas: Cita[];
  hoy: string;
  ahora: Date;
  onClose: () => void;
}) {
  const o = ocurrencia;
  const otras = o ? proximas(citas, ahora, 4).filter((x) => !(x.cita.id === o.cita.id && x.fecha === o.fecha)).slice(0, 3) : [];
  return (
    <Sheet open={o !== null} onClose={onClose} label={o ? o.cita.titulo : "Cita del grupo"}>
      {o ? (
        <>
          <SheetTitulo>{o.cita.titulo}</SheetTitulo>
          <SheetDescripcion>
            {o.cita.tipo === "quedada" ? "Quedada" : "Horario del grupo"} · {fechaLarga(o.fecha)}
            {o.estado === "cancelada" ? " · cancelada" : o.estado === "movida" ? " · cambiada solo ese día" : ""}
          </SheetDescripcion>
          <div className={styles.datos}>
            <Clock size={20} aria-hidden />
            <div>
              {horaCorta(o.hora)} · {o.cita.duracionMin < 60 ? "unos" : "unas"} {duracionAlMinuto(o.cita.duracionMin * 60)}<small>Hasta las {horaFin(o.hora, o.cita.duracionMin)}</small>
            </div>
            <MapPin size={20} aria-hidden />
            <div>{o.lugar || "Sin lugar"}</div>
            {o.nota || o.cita.nota ? (
              <>
                <MessageSquareText size={20} aria-hidden />
                <div>{o.nota || o.cita.nota}</div>
              </>
            ) : null}
          </div>
          {o.estado !== "cancelada" ? <TiempoALaHora o={o} /> : null}
          {otras.length > 0 ? (
            <ul className={styles.filas} aria-label="Próximas">
              {otras.map((x) => (
                <li key={`${x.cita.id}-${x.fecha}`}>
                  <span>
                    {x.cita.titulo} · {cuandoCorto(x.fecha, hoy)} · {horaCorta(x.hora)}
                  </span>
                  <span>{x.estado === "cancelada" ? "cancelada" : x.lugar}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <SheetAcciones>
            {o.lugar ? (
              <a
                href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(o.lugar)}`}
                target="_blank"
                rel="noreferrer"
                className={buttonClassName({ variant: "outline", size: "grande" })}
              >
                Cómo llegar
              </a>
            ) : (
              <button type="button" onClick={onClose} className={buttonClassName({ variant: "outline", size: "grande" })}>
                Hecho
              </button>
            )}
          </SheetAcciones>
        </>
      ) : null}
    </Sheet>
  );
}
