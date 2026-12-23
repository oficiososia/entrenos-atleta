import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowRightLeft, ChevronRight, FileX2, Repeat } from "lucide-react";

import { TarjetaDeFicha } from "@/components/detalle/piezas";
import { MiniaturaDeDemostracion } from "@/components/ejercicios/demostracion";
import { Compartido, nombreCompartido } from "@/components/layout/transiciones";
import { SportIcon } from "@/components/icons/sport";
import { Icon } from "@/components/ui/icon";
import type { StrengthItem } from "@/lib/athlete/strength";
import { disciplineColor, zoneTextColor } from "@/lib/design/tokens";
import { conGuion, duracionAlMinuto, palabraDeIntensidad } from "@/lib/detalle-sesion/pasos";
import { planDeLaSesion } from "@/lib/fuerza-guiada/plan";
import { metros } from "@/lib/previsualizacion/previsualizacion";
import type { EntrenoPorBloques, Fila, FilaSerie, PiezaDeSerie } from "@/lib/workouts/entreno-por-bloques";
import type { MaterialDeSesion } from "@/lib/workouts/material-de-sesion";

import s from "./ficha.module.css";

/**
 * LO PROPIO DE CADA DISCIPLINA en la ficha de la sesión (23-dic-2026): el
 * material y la hoja de la piscina, los ejercicios de fuerza, la cabecera de
 * un tramo del encadenado con su transición y el texto del entrenador. De
 * servidor todo; solo pinta lo que la sesión trae.
 */

type Rangos = Readonly<Record<string, string>> | undefined;

const mayuscula = (t: string) => (t ? t.charAt(0).toLocaleUpperCase("es") + t.slice(1) : t);

/* ─────────────────────────────────────────────────────────────  Natación */

/** El material de toda la sesión: «Palas 600 m», «Pull», «Tabla». */
export function MaterialDeLaSesion({ material }: { material: readonly MaterialDeSesion[] }) {
  if (material.length === 0) return null;
  return (
    <TarjetaDeFicha>
      <ul className={s.chips}>
        {material.map((m) => (
          <li key={m.material} className={s.chipDeMaterial}>
            {mayuscula(m.etiqueta)}
            {m.metros ? <small>{metros(m.metros)}</small> : m.segundos ? <small>{duracionAlMinuto(m.segundos)}</small> : null}
          </li>
        ))}
      </ul>
    </TarjetaDeFicha>
  );
}

function Zona({ zona, hasta, rangos }: { zona: string | null; hasta: string | null; rangos: Rangos }) {
  if (!zona) return null;
  const rango = rangos?.[zona];
  return (
    <>
      <strong style={{ color: zoneTextColor(zona) }}>
        {zona}
        {hasta ? ` a ${hasta}` : ""}
      </strong>
      {rango && !hasta ? ` ${conGuion(rango)}` : ""}
    </>
  );
}

const pieza = (p: PiezaDeSerie) => [p.dosis, p.zona, ...p.etiquetas, p.nota].filter(Boolean).join(" ");

/**
 * Lo que se nada en una serie. Lo escrito manda (material, técnica, nota); una
 * serie que no trae nada escrito dice su intensidad con palabras («Suave»), que
 * sale de su zona: la columna de en medio nunca se queda vacía.
 */
function queSeNada(fila: FilaSerie): string {
  const escrito = [...fila.etiquetas, fila.nota].filter(Boolean).join(", ");
  if (escrito) return mayuscula(escrito);
  if (fila.piezas.length > 1 || fila.alternas) return "";
  return fila.zona ? palabraDeIntensidad(fila.zonaHasta ?? fila.zona) : "Nado";
}

function Serie({ fila, rangos }: { fila: FilaSerie; rangos: Rangos }) {
  const que = queSeNada(fila);
  const dosis = fila.veces != null && fila.dosis ? `${fila.veces} × ${fila.dosis}` : (fila.dosis ?? (fila.veces != null ? `${fila.veces} ×` : ""));
  return (
    <li className={s.serie}>
      <span className={s.serieDosis}>{dosis}</span>
      <span className={s.serieTexto}>
        {que || null}
        {fila.zona ? (
          <span>
            <Zona zona={fila.zona} hasta={fila.zonaHasta} rangos={rangos} />
          </span>
        ) : null}
        {fila.piezas.length > 1 ? <span>{fila.piezas.map(pieza).join(" + ")}</span> : null}
        {fila.alternas?.map((a, i) => <span key={i}>{`${i + 1}ª: ${a.map(pieza).join(" + ")}`}</span>)}
      </span>
      <span className={s.serieSalida}>{fila.salida ?? (fila.descanso ? `desc. ${fila.descanso}` : "")}</span>
    </li>
  );
}

function FilaDeHoja({ fila, rangos }: { fila: Fila; rangos: Rangos }) {
  if (fila.tipo === "serie") return <Serie fila={fila} rangos={rangos} />;
  if (fila.tipo === "texto") return <li className={s.hojaTexto}>{fila.texto}</li>;
  return (
    <li className={s.hojaGrupo}>
      <p className={s.veces}>
        <Repeat aria-hidden />
        {fila.veces} veces{fila.total ? `, ${fila.total}` : ""}
      </p>
      <ol>
        {fila.filas.map((f, i) => (
          <FilaDeHoja key={i} fila={f} rangos={rangos} />
        ))}
      </ol>
    </li>
  );
}

const conMiles = (total: string) => total.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/**
 * «La hoja de la piscina»: las series por bloques, como en el borde de la
 * calle. Cada bloque con nombre lleva su subtotal al lado («Calentamiento ·
 * 400 m»); el total de la sesión ya está en las cifras de cabecera.
 */
export function HojaDePiscina({ entreno, rangos, pie }: { entreno: EntrenoPorBloques; rangos?: Rangos; pie?: ReactNode }) {
  return (
    <TarjetaDeFicha className={s.hoja}>
      {entreno.secciones.map((sec, i) => (
        <section key={i} className={s.hojaSeccion}>
          {sec.titulo || sec.total ? (
            <h3 className={s.hojaCabeza}>
              <span>{sec.titulo ?? "Series"}</span>
              {sec.total ? <span>{conMiles(sec.total)}</span> : null}
            </h3>
          ) : null}
          <ol className={s.hojaFilas}>
            {sec.filas.map((f, j) => (
              <FilaDeHoja key={j} fila={f} rangos={rangos} />
            ))}
          </ol>
        </section>
      ))}
      {pie}
    </TarjetaDeFicha>
  );
}

/** ¿Alguna serie de la hoja va por zona? */
export function hojaConZonas(entreno: EntrenoPorBloques): boolean {
  const mirar = (filas: readonly Fila[]): boolean =>
    filas.some((f) => (f.tipo === "serie" ? Boolean(f.zona) || f.piezas.some((p) => p.zona) : f.tipo === "grupo" ? mirar(f.filas) : false));
  return entreno.secciones.some((sec) => mirar(sec.filas));
}

/* ──────────────────────────────────────────────────  Sin umbral todavía */

const QUE_FALTA = {
  ciclismo: "Añade tu FTP para ver los vatios",
  carrera: "Añade tu ritmo de umbral para ver los ritmos",
  natacion: "Añade tu CSS para ver los ritmos",
} as const;

/**
 * La última fila de los pasos cuando el atleta no tiene umbral en ese deporte:
 * los pasos dicen solo su zona y esta fila lleva a «Zonas y umbrales», donde se
 * pone. Con umbral no sale: cada paso ya dice sus vatios o su ritmo.
 */
export function FilaDelUmbral({ deporte }: { deporte: keyof typeof QUE_FALTA }) {
  return (
    <Link href="/zonas" className={`${s.filaEnlace} ${s.filaDelUmbral}`}>
      <span>
        <b>{QUE_FALTA[deporte]}</b>
        <span>Zonas y umbrales</span>
      </span>
      <ChevronRight aria-hidden />
    </Link>
  );
}

/* ───────────────────────────────────────────────────────────────  Fuerza */

/**
 * Los ejercicios, con su vídeo o foto (se abre al tocar la miniatura: el
 * vídeo en bucle y con su pausa, la foto fija, y el crédito si la licencia lo
 * pide). La carga, solo la que pautó el entrenador (% de 1RM): los kilos los
 * pone el atleta en la fuerza guiada.
 */
export function EjerciciosDeFuerza({ items }: { items: StrengthItem[] }) {
  const { ejercicios } = planDeLaSesion(items);
  return (
    <TarjetaDeFicha>
      <ol className={s.ejercicios}>
        {ejercicios.map((e) => (
          <li key={e.itemId} className={s.ejercicio}>
            <span className={s.mini}>
              {e.media ? <MiniaturaDeDemostracion media={e.media} nombre={e.nombre} /> : <Icon name="fuerza" aria-hidden />}
            </span>
            <span className={s.ejercicioTexto}>
              <span className={s.ejercicioNombre}>
                {/* Punta del elemento compartido `ejercicio-<id>`: al «Empezar»,
                    el nombre viaja al título de la serie en curso (fuerza guiada). */}
                {e.itemId != null ? (
                  <Compartido nombre={nombreCompartido.ejercicio(String(e.itemId))}>
                    <span>{e.nombre}</span>
                  </Compartido>
                ) : (
                  e.nombre
                )}
                {e.principal ? <span className={s.principal}>Principal</span> : null}
              </span>
              <span className={s.ejercicioDosis}>
                <b>{e.dosis.replace(/(\d)s$/, "$1 s")}</b>
                {e.carga ? `, ${e.carga}` : ""}
              </span>
              {e.descansoS > 0 ? <span className={s.ejercicioPie}>Descanso {e.descanso.replace(/(\d)s$/, "$1 s")}</span> : null}
              {e.nota ? <span className={s.ejercicioPie}>{e.nota}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </TarjetaDeFicha>
  );
}

/* ───────────────────────────────────────────────────────────  Encadenado */

type Deporte = "natacion" | "ciclismo" | "carrera" | null;

/** La cabecera de un tramo del encadenado: su icono, su título y lo que dura. */
export function CabezaDeTramo({ deporte, titulo, cifra }: { deporte: Deporte; titulo: string; cifra?: string | null }) {
  return (
    <div className={s.tramoCabeza}>
      <span
        className={s.tramoIcono}
        style={{ "--tinte": disciplineColor(deporte), "--tinte-texto": disciplineColor(deporte) } as CSSProperties}
        aria-hidden
      >
        <SportIcon discipline={deporte} />
      </span>
      <span className={s.tramoTitulo}>{titulo}</span>
      {cifra ? <span className={s.tramoCifra}>{cifra}</span> : null}
    </div>
  );
}

/** Lo que une los dos tramos: se pasa de uno a otro sin parar el reloj. */
export function Transicion({ children = "Transición" }: { children?: ReactNode }) {
  return (
    <p className={s.transicion}>
      <ArrowRightLeft aria-hidden />
      {children}
    </p>
  );
}

/* ─────────────────────────────────────────────────────────  Solo texto */

/** Lo que escribió el entrenador, tal cual, y por qué no hay fichero para el reloj. */
export function TextoDelEntrenador({ texto, motivo }: { texto: string; motivo?: string | null }) {
  return (
    <>
      <TarjetaDeFicha>
        {texto ? (
          <p className={s.texto}>{texto}</p>
        ) : (
          <p className={`${s.texto} ${s.textoApagado}`}>Tu entrenador no ha detallado los pasos de esta sesión.</p>
        )}
      </TarjetaDeFicha>
      {motivo ? (
        <TarjetaDeFicha className={s.sinArchivo}>
          <FileX2 aria-hidden />
          <p>
            <b>Sin archivo para el reloj</b>
            <span>{motivo}</span>
          </p>
        </TarjetaDeFicha>
      ) : null}
    </>
  );
}
