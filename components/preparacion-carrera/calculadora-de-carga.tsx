"use client";

import { useId, useState } from "react";

import type { BandasDeLaCalculadora } from "@/lib/preparacion-carrera/carga-de-hidratos";
import { filasConMiPeso, TEXTOS_DE_LA_CALCULADORA, TEXTOS_DE_LA_CARGA } from "@/lib/preparacion-carrera/informe";

import c from "./calculadora-de-carga.module.css";
import { IdeaDeHidratos } from "./idea-de-hidratos";

/**
 * LA CALCULADORA CON SU PESO (entrenos-online/docs/legal/preparar-carrera/
 * VALIDACION-PESO.md, diseño «L»; VALIDACION-PLAN-COMIDAS C8): la persona escribe
 * su peso y SU NAVEGADOR escala la TABLA ENTERA de su carga comida a comida y el
 * desayuno del día D con la banda por kilo de su nivel que aprobó su entrenador
 * (`filasConMiPeso` → `cargaConMiPeso`, carga-de-hidratos.ts), con sus ejemplos: «equivale,
 * por ejemplo, a…» con las ideas de SU biblioteca (`bandas.ideas`, la copia de la versión) y el
 * peso de cada ración, para que «560 g» se lea en platos (mejora 5, 4-dic).
 *
 * El peso NO SALE DE AQUÍ: estado solo en memoria; sin `<form>` (ni antepasado),
 * sin `name` y con `autocomplete="off"`; nada en `localStorage`, cookies ni la
 * URL; no se precarga de la ficha (`body_weight_kg`) ni lo ve el entrenador ni
 * la IA. Lo mismo la tabla escalada: tabla ÷ banda = el peso. Lo vigila `calculadora-de-carga.test.tsx` (espía la red y el almacenamiento).
 *
 * No se pinta si no consta que es mayor de edad (`adulto` ≠ true) o la versión no
 * trae bandas (`bandasDeLaCalculadora` = null). Sin consentimiento: un aviso fijo
 * encima (TEXTOS.md §4.5) y, debajo, la regla y la derivación, que pinta el
 * informe (`InformeCarrera`, que la recibe en su hueco `calculadora`, entre la tabla por kilos
 * y la regla). Va DENTRO del informe: la tabla lleva las clases planas de la carga del pintor
 * (`tomas-tabla carga-comidas`, `informe-carrera.css`) y se lee igual que la suya; lo propio
 * (el aviso y el campo), en `calculadora-de-carga.module.css`. Al imprimir sale lo que haya escrito (es su papel);
 * vacía, no sale. Ni kcal, ni peso objetivo, ni dieta: solo gramos de hidratos.
 */

/** «70», «70,5» o «70.5» → 70.5; lo demás (vacío, letras, más de 3 cifras), null. */
export function pesoEscrito(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d{1,3}(?:\.\d{1,2})?$/u.test(t)) return null;
  return Number(t);
}

const [AVISO_FUERTE, ...AVISO_RESTO] = TEXTOS_DE_LA_CALCULADORA.aviso.split(/(?<=\.) /u);

export function CalculadoraDeCarga({ bandas, adulto, fecha = null }: { bandas: BandasDeLaCalculadora | null; adulto: boolean; fecha?: string | null }) {
  const [texto, setTexto] = useState("");
  const id = useId();
  if (adulto !== true || !bandas) return null;

  const peso = pesoEscrito(texto);
  const resultado = peso === null ? null : filasConMiPeso(peso, bandas, fecha);
  const escrito = texto.trim() !== "";

  return (
    <section className={c.calculadora} aria-label="Con tu peso" data-bloque="calculadora" data-vacia={escrito ? undefined : ""}>
      <p className={c.aviso}>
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
        <div aria-live="polite">
          <table className="tomas-tabla carga-comidas">
            <caption>Con tu peso{resultado.dia ? ` · un día de carga, unos ${resultado.dia} de hidratos, repartidos así` : ""}</caption>
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col">Hora</th>
                <th scope="col">Comida</th>
                <th scope="col">Hidratos</th>
                <th scope="col">{TEXTOS_DE_LA_CARGA.columna_ejemplos}</th>
              </tr>
            </thead>
            <tbody>
              {resultado.filas.map((f) => (
                <tr key={`${f.dia}-${f.comida}`}>
                  <td className="carga-dia">{f.dia}</td>
                  <td className="tomas-num carga-hora">{f.hora}</td>
                  <td className="carga-comida">{f.comida}</td>
                  <td className="tomas-num carga-g">{f.g}</td>
                  <td className="carga-ejemplos">
                    {f.ejemplos.map((ej, i) => (
                      <IdeaDeHidratos key={ej} idea={ej} primera={i === 0} />
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : escrito ? (
        <p className="nota" aria-live="polite">
          {TEXTOS_DE_LA_CALCULADORA.fuera}
        </p>
      ) : null}
      {resultado?.recortado ? <p className="tomas-cifras">{TEXTOS_DE_LA_CALCULADORA.tope}</p> : null}
    </section>
  );
}
