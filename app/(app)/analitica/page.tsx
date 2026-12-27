import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { Revelado } from "@/components/layout/transiciones";
import { FormaInteractiva } from "@/components/forma/forma-interactiva";
import { diasConForma, esFormaOrientativa } from "@/components/forma/forma";
import { FormaVacia } from "@/components/forma/tarjeta-de-forma";
import { Portada, type IdDeAnalisis } from "@/components/analitica/portada";
import { FormaEsqueleto } from "@/components/analitica/forma-esqueleto";
import { HuesoDeCifra } from "@/components/analitica/esqueletos";
import { MiniBarras, MiniCurva, MiniZonas } from "@/components/analitica/minis";
import { EstadoDePicos } from "@/components/analitica/estado-de-picos";
import { fechaCorta, fmtDistancia, fmtDuracion, fmtRitmo, fmtTiempo } from "@/components/analitica/formatos";
import {
  DIAS_DE_ZONAS,
  leerCurvas,
  leerForma,
  leerPotenciaDeCarrera,
  leerVolumen,
  leerZonas,
} from "@/components/analitica/lecturas";
import { curvaDePotencia, curvaDeRitmo, pctSuave } from "@/components/analitica/curvas";
import { horasYMinutos } from "@/lib/actividades/volumen-semanal";
import { mejoresMarcas } from "@/lib/actividades/marcas-del-atleta";
import type { LecturaDePicos } from "@/lib/actividades/cached-queries";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Analítica" };

/**
 * ANALÍTICA (dirección A · Resumen, 23-dic-2026). La página no espera a nada:
 * pinta el armazón con el título, y cada hueco pide lo suyo y se revela por su
 * cuenta (el esqueleto tiene la caja exacta, así que no se mueve nada).
 *
 * LAS CURVAS (marcas, potencia y carrera) salen de la copia guardada de los
 * picos, como siempre: la petición nunca calcula. Si se están poniendo al día
 * se dice al pie con su fecha; la primera vez, cada fila dice «Calculando tus
 * curvas…» y UN sondeo (`<EstadoDePicos callado>`) refresca al acabar.
 */
export default function AnaliticaPage() {
  const fila = (nodo: ReactNode) => <Revelado fallback={<HuesoDeCifra />}>{nodo}</Revelado>;
  const mini = (nodo: ReactNode) => <Suspense fallback={null}>{nodo}</Suspense>;
  const cifra: Record<IdDeAnalisis, ReactNode> = {
    volumen: fila(<CifraDeVolumen />),
    zonas: fila(<CifraDeZonas />),
    marcas: fila(<CifraDeMarcas />),
    potencia: fila(<CifraDePotencia />),
    carrera: fila(<CifraDeCarrera />),
  };
  const minis: Record<IdDeAnalisis, ReactNode> = {
    volumen: mini(<MiniDeVolumen />),
    zonas: mini(<MiniDeZonas />),
    marcas: mini(<MiniDeMarcas />),
    potencia: mini(<MiniDePotencia />),
    carrera: mini(<MiniDeCarrera />),
  };
  return (
    <Portada
      forma={
        <Revelado fallback={<FormaEsqueleto />}>
          <Forma />
        </Revelado>
      }
      cifra={cifra}
      mini={minis}
      pie={
        <Suspense fallback={null}>
          <Notas />
        </Suspense>
      }
    />
  );
}

/* ───────────────────────────────────────────────────────────── Tu forma */

async function Forma() {
  const f = await leerForma();
  if (!f.ok) {
    return (
      <div className={s.tarjeta}>
        <p className={s.vacio}>
          <b>No se pudo leer tu forma</b>
          Vuelve a entrar en un momento.
        </p>
      </div>
    );
  }
  if (diasConForma(f.serie) === 0) return <FormaVacia />;
  return (
    <>
      <FormaInteractiva serie={f.serie} sinDatosDesde={f.sinDatosDesde ?? undefined} />
      {f.sinDatosDesde ? (
        <p className={s.notas}>
          No nos ha llegado ninguna actividad desde el {fechaCorta(f.sinDatosDesde)}. Si has entrenado después, aquí falta.
        </p>
      ) : null}
      {esFormaOrientativa(diasConForma(f.serie)) ? (
        <p className={s.notas}>
          La forma necesita unas 6 semanas de entrenos para ser fiable. Lo que ves es el arranque.
        </p>
      ) : null}
    </>
  );
}

/** Al final de la portada: el sondeo de las curvas y, si son de otro día, su fecha. Nada de arriba se mueve. */
async function Notas() {
  const { lectura } = await leerCurvas();
  const vieja = lectura.ok ? lectura.actualizadoEl : null;
  return (
    <>
      {/* El sondeo de las curvas: uno para toda la portada. */}
      {!lectura.ok && lectura.calculando ? <EstadoDePicos modo="calculando" callado /> : null}
      {vieja ? (
        <>
          <EstadoDePicos modo="al-dia" />
          <p className={s.notas}>Curvas actualizadas el {fechaCorta(vieja)} · poniéndose al día</p>
        </>
      ) : null}
    </>
  );
}

/* ──────────────────────────────────────────────────────────── Las filas */

const Texto = ({ children }: { children: ReactNode }) => <span>{children}</span>;

async function CifraDeVolumen() {
  const v = await leerVolumen();
  if (!v.ok) return <Texto>No se pudo leer</Texto>;
  const esta = v.volumen.semanas.at(-1)!;
  return <Texto>{esta.total > 0 ? `${horasYMinutos(esta.total)} esta semana` : "Nada esta semana"}</Texto>;
}

async function MiniDeVolumen() {
  const v = await leerVolumen();
  if (!v.ok || v.volumen.semanas.every((x) => x.total === 0)) return null;
  return <MiniBarras valores={v.volumen.semanas.map((x) => x.total)} />;
}

async function CifraDeZonas() {
  const z = await leerZonas("all");
  if (!z.ok) return <Texto>No se pudo leer</Texto>;
  if (z.zonas.totalSeconds <= 0) return <Texto>Sin pulso en {DIAS_DE_ZONAS} días</Texto>;
  return (
    <Texto>
      {pctSuave(z.zonas.perZone)}&nbsp;% en suave, {DIAS_DE_ZONAS} días
    </Texto>
  );
}

async function MiniDeZonas() {
  const z = await leerZonas("all");
  if (!z.ok || z.zonas.totalSeconds <= 0) return null;
  return <MiniZonas zonas={z.zonas.perZone} />;
}

/** Lo que dice una fila de curvas mientras no hay curvas. Corto: cabe en una línea a 360 px. */
function SinCurvas({ calculando }: { calculando: boolean }) {
  return calculando ? (
    <>
      <Loader2 className={`animate-spin motion-reduce:animate-none ${s.giro}`} aria-hidden />
      <Texto>Calculando…</Texto>
    </>
  ) : (
    <Texto>No se pudieron leer</Texto>
  );
}

async function CifraDeMarcas() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return <SinCurvas calculando={lectura.calculando === true} />;
  const marcas = mejoresMarcas({ ...lectura.porPeriodo.todo, hoy: lectura.hoy, bici: true, carrera: true });
  const m = marcas.find((x) => x.nueva) ?? marcas[0];
  if (!m) return <Texto>Aún sin marcas</Texto>;
  const cual =
    m.disciplina === "carrera"
      ? `${fmtDistancia(m.distanciaM)} en ${fmtTiempo(m.segundos)}`
      : `${fmtDuracion(m.duracionS)} a ${Math.round(m.vatios)} W`;
  return <Texto>{m.nueva ? `Récord: ${cual}` : `Tu mejor ${cual}`}</Texto>;
}

async function MiniDeMarcas() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return null;
  const n = mejoresMarcas({ ...lectura.porPeriodo.todo, hoy: lectura.hoy, bici: true, carrera: true }).length;
  return n > 0 ? <span className={s.miniCifra}>{n}</span> : null;
}

async function CifraDePotencia() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return <SinCurvas calculando={lectura.calculando === true} />;
  if (lectura.modelo.conPotencia <= 0) return <Texto>Sin potenciómetro</Texto>;
  const modelo = fitPowerDurationModel(lectura.modelo.puntos);
  return <Texto>{modelo ? `Potencia crítica ${Math.round(modelo.cp)} W` : "Aún sin modelo"}</Texto>;
}

async function MiniDePotencia() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return null;
  return <MiniCurva puntos={curvaDePotencia(lectura.modelo)} color="var(--ico-potencia)" />;
}

/** La curva de ritmo que enseña Carrera: la de los últimos 90 días, o la de siempre si no llega a dos puntos. */
function ritmoVigente(lectura: Extract<LecturaDePicos, { ok: true }>) {
  const de90 = lectura.porPeriodo["90d"].ritmo;
  return curvaDeRitmo(de90).length >= 2 ? de90 : lectura.porPeriodo.todo.ritmo;
}

async function CifraDeCarrera() {
  const [{ lectura }, potencia] = await Promise.all([leerCurvas(), leerPotenciaDeCarrera()]);
  if (!lectura.ok) return <SinCurvas calculando={lectura.calculando === true} />;
  // La misma curva que su pantalla: la de 90 días, o la de siempre si no hay.
  const con = ritmoVigente(lectura).puntos.filter((x) => x.segundos != null && x.segundos > 0);
  const p = con.find((x) => x.distancia_m === 5000) ?? con.at(-1);
  const w = potencia.hasPower && potencia.model ? Math.round(potencia.model.cp) : null;
  if (!p?.segundos) return <Texto>{w ? `Potencia crítica ${w} W` : "Aún sin ritmos"}</Texto>;
  return (
    <Texto>
      {fmtRitmo(p.segundos, p.distancia_m)}/km en {fmtDistancia(p.distancia_m)}
    </Texto>
  );
}

async function MiniDeCarrera() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return null;
  return <MiniCurva puntos={curvaDeRitmo(ritmoVigente(lectura))} color="var(--ico-carrera)" invertir />;
}
