"use client";

import { useId, useState } from "react";

import { filasConMiPeso, TEXTOS_DE_LA_CALCULADORA, type BandasDeLaCalculadora } from "@/lib/preparacion-carrera/informe";

import c from "./calculadora-de-carga.module.css";
import s from "./informe-impreso.module.css";

/**
 * LA CALCULADORA CON SU PESO (entrenos-online/docs/legal/preparar-carrera/
 * VALIDACION-PESO.md, diseño «L»): la persona escribe su peso y SU NAVEGADOR
 * multiplica la banda por kilo que aprobó su entrenador (solo la carga, R3, y
 * la comida previa, R4; `filasConMiPeso` → `cargaConMiPeso`, reglas.ts).
 *
 * El peso NO SALE DE AQUÍ: estado solo en memoria; sin `<form>` (ni antepasado),
 * sin `name` y con `autocomplete="off"`; nada en `localStorage`, cookies ni la
 * URL; no se precarga de la ficha (`body_weight_kg`) ni lo ve el entrenador ni
 * la IA. Lo vigila `calculadora-de-carga.test.tsx` (espía la red y el almacenamiento).
 *
 * No se pinta si no consta que es mayor de edad (`adulto` ≠ true) o la versión no
 * trae bandas (`bandasDeLaCalculadora` = null). Sin consentimiento: un aviso fijo
 * encima (TEXTOS.md §4.5) y, debajo, la regla y la derivación, que pinta el
 * informe (`InformeImpreso`). Al imprimir sale lo que haya escrito (es su papel);
 * vacía, no sale. Ni kcal, ni peso objetivo, ni dieta: solo gramos de hidratos.
 */

/** «70», «70,5» o «70.5» → 70.5; lo demás (vacío, letras, más de 3 cifras), null. */
export function pesoEscrito(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d{1,3}(?:\.\d{1,2})?$/u.test(t)) return null;
  return Number(t);
}

const [AVISO_FUERTE, ...AVISO_RESTO] = TEXTOS_DE_LA_CALCULADORA.aviso.split(/(?<=\.) /u);

export function CalculadoraDeCarga({ bandas, adulto }: { bandas: BandasDeLaCalculadora | null; adulto: boolean }) {
  const [texto, setTexto] = useState("");
  const id = useId();
  if (adulto !== true || !bandas) return null;

  const peso = pesoEscrito(texto);
  const resultado = peso === null ? null : filasConMiPeso(peso, bandas);
  const escrito = texto.trim() !== "";

  return (
    <section className={c.calculadora} aria-label="Con tu peso" data-bloque="calculadora" data-vacia={escrito ? undefined : ""}>
      <p className={s.recuadro}>
        <strong>{AVISO_FUERTE}</strong> {AVISO_RESTO.join(" ")}
      </p>
      <div className={c.fila}>
        <label htmlFor={id} className={c.etiqueta}>
          {TEXTOS_DE_LA_CALCULADORA.campo}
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
          data-1p-ignore=""
          data-lpignore="true"
        />
      </div>
      {resultado ? (
        <table className={`${s.tabla} ${s.tablaFija} ${s.entera}`} aria-live="polite">
          <caption>Con tu peso</caption>
          <tbody>
            {resultado.filas.map((f) => (
              <tr key={f.que}>
                <th scope="row" className={s.colCarga}>
                  {f.que}
                </th>
                <td>{f.valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : escrito ? (
        <p className={s.nota} aria-live="polite">
          {TEXTOS_DE_LA_CALCULADORA.fuera}
        </p>
      ) : null}
      {resultado?.recortado ? <p className={s.fuente}>{TEXTOS_DE_LA_CALCULADORA.tope}</p> : null}
    </section>
  );
}
