"use client";

import { Fragment, useId, useState, type ReactNode } from "react";

import type { BandasDeLaCalculadora } from "@/lib/preparacion-carrera/carga-de-hidratos";
import { filasConMiPeso, TEXTOS_DE_LA_CALCULADORA, TEXTOS_DE_LA_CARGA, type FilaDeLaSeccionDeLaCarga } from "@/lib/preparacion-carrera/informe";

import c from "./calculadora-de-carga.module.css";

/**
 * LA CARGA CON SU PESO (entrenos-online/docs/legal/preparar-carrera/VALIDACION-PESO.md, diseño
 * «L»; VALIDACION-PLAN-COMIDAS C8). Va en el HUECO `calculadora` del pintor (`InformeCarrera`,
 * `HuecoDeLaCalculadora`), EN EL SITIO de la tabla de la carga: arriba, «Tu peso [__] kg» con su
 * aviso; debajo, la decisión que le da el pintor y UNA tabla, la de la carga comida a comida:
 *   · sin peso (o fuera de 35–150 kg), las filas de la versión aprobada (`filasSinTuPeso`), con la
 *     marca «Para 50–75 kg» (`PESOS_SIN_TU_PESO`: las cifras del motor son para esa franja);
 *   · con su peso, la misma tabla escalada por SU NAVEGADOR con la banda por kilo de su nivel que
 *     aprobó su entrenador (`filasConMiPeso` → `cargaConMiPeso`, carga-de-hidratos.ts): los gramos
 *     de cada comida, el total del día y las ideas de cada toma, de la misma biblioteca y con las
 *     mismas raciones prácticas (`ejemplosDeHidratos`: cada alimento sube en SU paso, el pan de
 *     10 en 10 g, las piezas enteras). Ninguna cifra nueva de doctrina.
 * Cada toma es una fila (hora, comida, gramos) bajo su día; sus ideas, opciones A, B, C.
 *
 * El peso NO SALE DE AQUÍ: estado solo en memoria; sin `<form>` (ni antepasado), sin `name` y con
 * `autocomplete="off"`; nada en `localStorage` (VALIDACION-PESO §4, minimización), cookies ni la
 * URL; no se precarga de la ficha (`body_weight_kg`) ni lo ve el entrenador ni la IA. Lo mismo la
 * tabla escalada: tabla ÷ banda = el peso. Lo vigila `calculadora-de-carga.test.tsx` (espía la red
 * y el almacenamiento). El aviso (TEXTOS.md §4.5): su primera frase, fija junto al campo; el
 * resto, en la ⓘ.
 *
 * No se pinta si no consta que es mayor de edad (`adulto` ≠ true) o la versión no trae bandas: el
 * pintor pone entonces su tabla. Al imprimir sale tal cual (con su peso, si lo ha escrito: es su
 * papel); la tabla general por kilos la pinta el pintor, solo para el papel.
 * Ni kcal, ni peso objetivo, ni dieta: solo gramos de hidratos.
 */

/** «70», «70,5» o «70.5» → 70.5; lo demás (vacío, letras, más de 3 cifras), null. */
export function pesoEscrito(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d{1,3}(?:\.\d{1,2})?$/u.test(t)) return null;
  return Number(t);
}

const [AVISO_FUERTE, ...AVISO_RESTO] = TEXTOS_DE_LA_CALCULADORA.aviso.split(/(?<=\.) /u);
const LETRAS = ["A", "B", "C", "D", "E"];

/** «60 g de pan blanco y …: ≈ 100 g de hidratos» → el texto y «≈ 100 g»; otra forma, tal cual. */
export function partirIdea(idea: string): { texto: string; g: string | null } {
  const m = /^([\s\S]*): (≈ \d+ g) de hidratos$/u.exec(idea);
  return m ? { texto: m[1]!, g: m[2]! } : { texto: idea, g: null };
}

/** Las filas por día, en su orden: «Viernes (D-2)» → sus tomas. */
function porDias(filas: FilaDeLaSeccionDeLaCarga[]): Array<{ dia: string; tomas: FilaDeLaSeccionDeLaCarga[] }> {
  const fuera: Array<{ dia: string; tomas: FilaDeLaSeccionDeLaCarga[] }> = [];
  for (const f of filas) {
    const ultimo = fuera.at(-1);
    if (ultimo && ultimo.dia === f.dia) ultimo.tomas.push(f);
    else fuera.push({ dia: f.dia, tomas: [f] });
  }
  return fuera;
}

/** «40–60 g» sin partir la unidad de su cifra. */
const sinPartir = (g: string) => g.replace(/ (?=g$)/u, " ");

export function CalculadoraDeCarga({
  bandas,
  adulto,
  fecha = null,
  sinPeso,
  children = null,
}: {
  bandas: BandasDeLaCalculadora | null;
  adulto: boolean;
  fecha?: string | null;
  /** Lo que dice la versión aprobada sin peso (`filasSinTuPeso`): sus filas y los gramos de un día de carga. */
  sinPeso: { filas: FilaDeLaSeccionDeLaCarga[]; dia: string | null };
  /** La decisión del pintor («Tu carrera dura…»), entre el peso y la tabla. */
  children?: ReactNode;
}) {
  const [texto, setTexto] = useState("");
  const id = useId();
  if (adulto !== true || !bandas) return null;

  const peso = pesoEscrito(texto);
  const conPeso = peso === null ? null : filasConMiPeso(peso, bandas, fecha);
  const escrito = texto.trim() !== "";
  const filas = conPeso ? conPeso.filas : sinPeso.filas;
  const dia = conPeso ? conPeso.dia : sinPeso.dia;
  const marca = conPeso ? `Con tus ${String(peso).replace(".", ",")} kg` : TEXTOS_DE_LA_CALCULADORA.sin_peso;

  return (
    <div className={c.calculadora} data-bloque="calculadora" data-con-peso={conPeso ? "" : undefined}>
      <div className={c.peso}>
        <div className={c.campoYEtiqueta}>
          <label htmlFor={id} className={c.etiqueta}>
            Tu peso
          </label>
          <input
            id={id}
            className={c.campo}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={6}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-describedby={`${id}-marca`}
            data-1p-ignore=""
            data-lpignore="true"
          />
          <span className={c.unidad}>kg</span>
        </div>
        <p className={c.marca} id={`${id}-marca`} aria-live="polite">
          {escrito && !conPeso ? (
            <span className={c.fuera}>{TEXTOS_DE_LA_CALCULADORA.fuera}</span>
          ) : (
            <>
              {dia ? <strong>{sinPartir(dia)} al día</strong> : null}
              <span>{marca}</span>
            </>
          )}
        </p>
        <details className={c.aviso}>
          <summary>
            <strong>{AVISO_FUERTE}</strong>
            <span className={c.info} aria-hidden="true">
              i
            </span>
          </summary>
          <p>{AVISO_RESTO.join(" ")}</p>
        </details>
      </div>

      {children}

      {filas.length > 0 ? (
        <table className={c.tabla}>
          <caption className={c.oculto}>{`${TEXTOS_DE_LA_CARGA.titulo}. ${marca}.`}</caption>
          <thead className={c.oculto}>
            <tr>
              <th scope="col">Hora</th>
              <th scope="col">Comida</th>
              <th scope="col">Hidratos</th>
            </tr>
          </thead>
          {porDias(filas).map((d) => (
            <tbody key={d.dia}>
              <tr className={c.dia}>
                <th scope="colgroup" colSpan={3}>
                  {d.dia}
                </th>
              </tr>
              {d.tomas.map((f) => (
                <Fragment key={`${f.dia}-${f.comida}`}>
                  <tr className={c.toma}>
                    <td className={c.hora}>{f.hora}</td>
                    <th scope="row" className={c.comida}>
                      {f.comida}
                    </th>
                    <td className={c.g}>{sinPartir(f.g)}</td>
                  </tr>
                  {f.ejemplos.length > 0 ? (
                    <tr className={c.opciones}>
                      <td colSpan={3}>
                        <ul aria-label={TEXTOS_DE_LA_CARGA.columna_ejemplos}>
                          {f.ejemplos.map((ej, i) => {
                            const { texto: que, g } = partirIdea(ej);
                            const letra = LETRAS[i] ?? String(i + 1);
                            return (
                              <li key={ej}>
                                <span className={c.letra} aria-label={`Opción ${letra}`}>
                                  {letra}
                                </span>
                                <span className={c.que}>{que}</span>
                                {g ? <span className={c.cifra}>{g}</span> : null}
                              </li>
                            );
                          })}
                        </ul>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          ))}
        </table>
      ) : null}
      {conPeso?.recortado ? <p className="tomas-cifras">{TEXTOS_DE_LA_CALCULADORA.tope}</p> : null}
    </div>
  );
}
