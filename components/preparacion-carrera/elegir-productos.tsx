"use client";

import { useMemo, useState } from "react";

import { casillaClassName } from "@/components/ui/casilla";
import { Icon } from "@/components/ui/icon";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CAMPO_PRODUCTOS, ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import {
  esDelCatalogo,
  LIMITES_DEL_PRODUCTO,
  MAX_NOMBRE_LIBRE,
  MAX_PRODUCTOS_ELEGIDOS,
  nombreConDatoDeSalud,
  nombreLibreValido,
  NOMBRE_LIBRE,
  TIPOS_DE_PRODUCTO,
  validarProductosElegidos,
  type ProductoDeNutricion,
  type ProductoElegido,
  type ProductoLibre,
  type TipoDeProducto,
} from "@/lib/preparacion-carrera/productos";
import { cn } from "@/lib/utils";

/**
 * LO QUE VAS A TOMAR EN CARRERA (NUTRICION-TOMAS.md §4): el selector de
 * productos del formulario de «Preparar una carrera» y de la página pública
 * (apagada), pensado para el móvil. El mismo contrato que el selector del
 * entrenador (`components/competiciones/productos-elegidos.tsx`, entrenos-online):
 *   · el CATÁLOGO por tipo y por marca (`<select>` nativo: en el móvil, la
 *     ruleta), con «sin verificar» marcado; uno sin verificar se puede pasar a
 *     ENTRADA LIBRE con su nombre puesto («Escribir las cifras de mi paquete»):
 *     cuentan las cifras de SU envase;
 *   · «Uno que no está»: tipo, nombre (≤ 40, opcional), hidratos (obligatorio),
 *     cafeína y sodio, POR UNIDAD;
 *   · la cafeína en carrera (sí / no) y, solo con «sí», si ya la ha probado.
 * Hasta 6. La lista viaja en el campo oculto `productos` (JSON) y se valida
 * con `validarProductosElegidos`, la MISMA regla que el servidor y la base: lo
 * que esa función no acepta no entra en la lista. Va dentro del `<form>` de
 * quien la usa (`preguntas-del-informe.tsx`).
 */

const TIPO: Record<TipoDeProducto, string> = { gel: "Gel", bebida: "Bebida", barrita: "Barrita", gominola: "Gominolas" };

const coma = (x: number) => x.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const unidad = (p: Pick<ProductoDeNutricion, "unidad_ml" | "unidad_g">) => (p.unidad_ml ? `${coma(p.unidad_ml)} ml` : p.unidad_g ? `${coma(p.unidad_g)} g` : null);

/** «Gel X · Marca · 60 ml»: lo que se lee en el desplegable y en la lista. */
const nombreDelCatalogo = (p: ProductoDeNutricion) => [p.nombre, p.marca, unidad(p)].filter(Boolean).join(" · ");

/** El nombre de uno sin verificar, pasado a entrada libre: solo los caracteres que admite y hasta 40. */
function nombreParaLibre(p: ProductoDeNutricion): string {
  const limpio = [...`${p.nombre}`]
    .filter((c) => NOMBRE_LIBRE.test(c))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NOMBRE_LIBRE)
    .trim();
  return nombreLibreValido(limpio) && !nombreConDatoDeSalud(limpio) ? limpio : "";
}

/** «30» o «30,5» → 30.5; vacío → null; lo demás → NaN. */
function leerCifra(t: string): number | null {
  const s = t.trim().replace(",", ".");
  if (s === "") return null;
  return /^\d{1,4}(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export interface Borrador {
  tipo: TipoDeProducto;
  nombre: string;
  hidratos: string;
  cafeina: string;
  sodio: string;
  /** Si viene de «Escribir las cifras de mi paquete»: el `ref` al que sustituye. */
  sustituye: string | null;
}

/** La cafeína empieza en 0: vacía es «no se sabe» y ese producto no entraría en el reparto. */
const BORRADOR_VACIO: Borrador = { tipo: "gel", nombre: "", hidratos: "", cafeina: "0", sodio: "", sustituye: null };

type ErroresDelBorrador = Partial<Record<"nombre" | "hidratos" | "cafeina" | "sodio" | "lista", string>>;

/** El borrador → una entrada libre, con el error de cada campo (los mismos topes que `validarProductosElegidos`). */
export function libreDelBorrador(b: Borrador): { libre: ProductoLibre | null; errores: ErroresDelBorrador } {
  const errores: ErroresDelBorrador = {};
  const nombre = b.nombre.trim() === "" ? null : b.nombre.trim();
  if (nombre !== null && !nombreLibreValido(nombre)) errores.nombre = `Hasta ${MAX_NOMBRE_LIBRE} letras o cifras, sin correo, enlace ni teléfono.`;
  // Art. 9 RGPD (VALIDACION-DATOS §5): nada de salud ni de dieta en el nombre (la base tampoco lo guarda).
  else if (nombre !== null && nombreConDatoDeSalud(nombre)) errores.nombre = "Sin datos de salud ni de dieta (gluten, lactosa, vegano…).";
  const h = leerCifra(b.hidratos);
  const [hMin, hMax] = LIMITES_DEL_PRODUCTO.hidratos_g;
  if (h === null || Number.isNaN(h) || h < hMin || h > hMax || Math.round(h * 10) / 10 !== h) errores.hidratos = `Hidratos de ${hMin} a ${hMax} g, con un decimal como mucho.`;
  const entero = (t: string, [min, max]: readonly [number, number], campo: "cafeina" | "sodio", texto: string) => {
    const v = leerCifra(t);
    if (v !== null && (Number.isNaN(v) || !Number.isInteger(v) || v < min || v > max)) errores[campo] = texto;
    return v;
  };
  const cafeina = entero(b.cafeina, LIMITES_DEL_PRODUCTO.cafeina_mg, "cafeina", `Cafeína de ${LIMITES_DEL_PRODUCTO.cafeina_mg[0]} a ${LIMITES_DEL_PRODUCTO.cafeina_mg[1]} mg, sin decimales.`);
  const sodio = entero(b.sodio, LIMITES_DEL_PRODUCTO.sodio_mg, "sodio", `Sodio de ${LIMITES_DEL_PRODUCTO.sodio_mg[0]} a ${LIMITES_DEL_PRODUCTO.sodio_mg[1]} mg, sin decimales.`);
  if (Object.keys(errores).length > 0) return { libre: null, errores };
  return { libre: { tipo: b.tipo, nombre, hidratos_g: h!, cafeina_mg: cafeina, sodio_mg: sodio }, errores };
}

function Cifras({ hidratos, cafeina, sodio, derivado }: { hidratos: number | null; cafeina: number | null; sodio: number | null; derivado: boolean }) {
  return (
    <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
      {hidratos !== null ? `${coma(hidratos)} g hidratos` : "? g hidratos"} · {cafeina === null ? "? cafeína" : cafeina > 0 ? `${cafeina} mg cafeína` : "sin cafeína"} ·{" "}
      {sodio === null ? "sodio ?" : derivado ? `≈${sodio} mg sodio*` : `${sodio} mg sodio`}
    </span>
  );
}

function ChipsDeUna({ nombre, titulo, valor, onCambio }: { nombre: "cafeina_quiere" | "cafeina_probada"; titulo: string; valor: string | null; onCambio: (v: string | null) => void }) {
  return (
    <fieldset className="grid gap-2">
      <legend className={cn(etiquetaClassName, "mb-1")}>{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(ETIQUETAS[nombre]) as Array<[string, string]>).map(([v, etiqueta]) => (
          <label key={v} className={casillaClassName(valor === v)}>
            <input type="radio" name={nombre} value={v} className="sr-only" checked={valor === v} onChange={() => onCambio(v)} onClick={() => valor === v && onCambio(null)} />
            {etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ElegirProductos({ catalogo, error }: { catalogo: readonly ProductoDeNutricion[] | null; error?: string }) {
  const [lista, setLista] = useState<ProductoElegido[]>([]);
  const [tipo, setTipo] = useState<TipoDeProducto | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [errores, setErrores] = useState<ErroresDelBorrador>({});
  const [quiere, setQuiere] = useState<string | null>(null);
  const [probada, setProbada] = useState<string | null>(null);

  const porId = useMemo(() => new Map((catalogo ?? []).map((p) => [p.id.toLowerCase(), p])), [catalogo]);
  const elegidos = new Set(lista.filter(esDelCatalogo).map((e) => e.ref.toLowerCase()));
  const lleno = lista.length >= MAX_PRODUCTOS_ELEGIDOS;
  const marcas = useMemo(() => {
    const m = new Map<string, ProductoDeNutricion[]>();
    for (const p of catalogo ?? []) if (!tipo || p.tipo === tipo) m.set(p.marca, [...(m.get(p.marca) ?? []), p]);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [catalogo, tipo]);
  const fechas = (catalogo ?? []).map((p) => p.verificado_at).sort();
  const hayDerivado = lista.some((e) => esDelCatalogo(e) && porId.get(e.ref.toLowerCase())?.sodio_origen === "derivado_de_sal");

  /** Solo entra lo que acepta `validarProductosElegidos` (la regla del servidor y de la base). */
  const poner = (nueva: ProductoElegido[]): boolean => {
    if (!validarProductosElegidos(nueva)) return false;
    setLista(nueva);
    return true;
  };

  const anadirDelCatalogo = (id: string) => {
    if (!id || lleno) return;
    poner([...lista, { ref: id }]);
  };

  const guardarBorrador = () => {
    if (!borrador) return;
    const { libre, errores: e } = libreDelBorrador(borrador);
    if (!libre) return setErrores(e);
    const nueva = borrador.sustituye ? lista.map((x) => (esDelCatalogo(x) && x.ref === borrador.sustituye ? { libre } : x)) : [...lista, { libre }];
    if (!poner(nueva)) return setErrores({ lista: `Hasta ${MAX_PRODUCTOS_ELEGIDOS} productos.` });
    setErrores({});
    setBorrador(null);
  };

  return (
    <section aria-labelledby="pc-productos" className="grid gap-3">
      <input type="hidden" name={CAMPO_PRODUCTOS} value={lista.length > 0 ? JSON.stringify(lista) : ""} />
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="pc-productos" className={etiquetaClassName}>
          Lo que vas a tomar en carrera (opcional)
        </h2>
        <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] tabular-nums">
          {lista.length}/{MAX_PRODUCTOS_ELEGIDOS}
        </span>
      </div>

      {lista.length > 0 ? (
        <ul className="grid gap-2" aria-label="Tus productos">
          {lista.map((e, i) => {
            const p = esDelCatalogo(e) ? porId.get(e.ref.toLowerCase()) : null;
            const l = esDelCatalogo(e) ? null : e.libre;
            const quitar = () => setLista(lista.filter((_, j) => j !== i));
            return (
              <li key={esDelCatalogo(e) ? e.ref : `libre-${i}`} className="flex items-start gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2 pr-1 pl-3">
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">
                    {p ? nombreDelCatalogo(p) : l ? `${l.nombre ?? TIPO[l.tipo]} · escrito por ti` : "Producto que ya no está en el catálogo"}
                  </span>
                  {p ? (
                    <Cifras hidratos={p.hidratos_g} cafeina={p.cafeina_mg} sodio={p.sodio_mg} derivado={p.sodio_origen === "derivado_de_sal"} />
                  ) : l ? (
                    <Cifras hidratos={l.hidratos_g} cafeina={l.cafeina_mg} sodio={l.sodio_mg} derivado={false} />
                  ) : null}
                  {p && !p.verificado ? (
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-warning-text)]">⚠ Sin verificar: no cuenta</span>
                      <button
                        type="button"
                        className="min-h-11 text-left text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)] underline underline-offset-4"
                        onClick={() => {
                          setErrores({});
                          setBorrador({ ...BORRADOR_VACIO, tipo: p.tipo, nombre: nombreParaLibre(p), sustituye: p.id });
                        }}
                      >
                        Escribir las cifras de mi paquete
                      </button>
                    </span>
                  ) : null}
                </div>
                <button type="button" onClick={quitar} aria-label={`Quitar ${p ? p.nombre : (l?.nombre ?? "este producto")}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full pulsable">
                  <Icon name="cerrar" className="size-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {catalogo && catalogo.length > 0 && !lleno ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo">
            <button type="button" className={casillaClassName(tipo === null)} aria-pressed={tipo === null} onClick={() => setTipo(null)}>
              Todos
            </button>
            {TIPOS_DE_PRODUCTO.map((t) => (
              <button key={t} type="button" className={casillaClassName(tipo === t)} aria-pressed={tipo === t} onClick={() => setTipo(t)}>
                {TIPO[t]}
              </button>
            ))}
          </div>
          <Select aria-label="Elegir del catálogo" value="" onChange={(ev) => anadirDelCatalogo(ev.currentTarget.value)}>
            <option value="">Elegir gel, bebida o barrita…</option>
            {marcas.map(([marca, productos]) => (
              <optgroup key={marca} label={marca}>
                {productos.map((p) => (
                  <option key={p.id} value={p.id} disabled={elegidos.has(p.id.toLowerCase())}>
                    {[p.nombre, unidad(p), p.hidratos_g !== null ? `${coma(p.hidratos_g)} g` : null, p.cafeina_mg ? `${p.cafeina_mg} mg cafeína` : null, p.verificado ? null : "sin verificar"]
                      .filter(Boolean)
                      .join(" · ")}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
      ) : null}

      {borrador ? (
        <fieldset
          className="grid gap-3 rounded-[var(--radio-control)] border border-[color:var(--color-border)] p-3"
          onKeyDown={(ev) => {
            // Intro en un campo del borrador lo añade; no envía el formulario de fuera.
            if (ev.key === "Enter" && (ev.target as HTMLElement).tagName === "INPUT") {
              ev.preventDefault();
              guardarBorrador();
            }
          }}
        >
          <legend className={cn(etiquetaClassName, "px-1")}>{borrador.sustituye ? "Las cifras de tu paquete" : "Uno que no está"}</legend>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo del producto">
            {TIPOS_DE_PRODUCTO.map((t) => (
              <button key={t} type="button" className={casillaClassName(borrador.tipo === t)} aria-pressed={borrador.tipo === t} onClick={() => setBorrador({ ...borrador, tipo: t })}>
                {TIPO[t]}
              </button>
            ))}
          </div>
          <label className="grid gap-1.5">
            <span className={etiquetaClassName}>Nombre (opcional)</span>
            <input
              className={inputClassName}
              value={borrador.nombre}
              maxLength={MAX_NOMBRE_LIBRE}
              autoComplete="off"
              aria-invalid={errores.nombre ? true : undefined}
              onChange={(ev) => setBorrador({ ...borrador, nombre: ev.currentTarget.value })}
            />
            {errores.nombre ? <span className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{errores.nombre}</span> : null}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["hidratos", "Hidratos", "g"],
                ["cafeina", "Cafeína", "mg"],
                ["sodio", "Sodio", "mg"],
              ] as const
            ).map(([k, titulo, u]) => (
              <label key={k} className="grid min-w-0 gap-1.5">
                <span className={etiquetaClassName}>
                  {titulo} <span className="font-normal text-[color:var(--color-fg-muted)]">{u}</span>
                </span>
                <input
                  className={cn(inputClassName, "px-2 text-center")}
                  inputMode={k === "hidratos" ? "decimal" : "numeric"}
                  value={borrador[k]}
                  maxLength={6}
                  aria-invalid={errores[k] ? true : undefined}
                  onChange={(ev) => setBorrador({ ...borrador, [k]: ev.currentTarget.value })}
                />
              </label>
            ))}
          </div>
          <p className="-mt-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Por unidad, como dice el envase. Los hidratos, obligatorios.</p>
          {[errores.hidratos, errores.cafeina, errores.sodio, errores.lista].filter(Boolean).map((t) => (
            <p key={t} className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
              {t}
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={casillaClassName(true)} onClick={guardarBorrador}>
              {borrador.sustituye ? "Usar mis cifras" : "Añadir"}
            </button>
            <button
              type="button"
              className={casillaClassName(false)}
              onClick={() => {
                setBorrador(null);
                setErrores({});
              }}
            >
              Cancelar
            </button>
          </div>
        </fieldset>
      ) : !lleno ? (
        <button
          type="button"
          className={cn(casillaClassName(false), "justify-self-start")}
          onClick={() => {
            setErrores({});
            setBorrador(BORRADOR_VACIO);
          }}
        >
          <Icon name="anadir" className="size-4" aria-hidden />
          Uno que no está
        </button>
      ) : null}

      {error ? (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      ) : null}

      <p className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">
        Las cifras de cada producto son las de su envase o su fabricante{fechas.length > 0 ? ` a ${fmtFecha(fechas[fechas.length - 1]!, true, false)}` : ""}. Comprueba la etiqueta del tuyo y sus ingredientes, sobre todo si tienes alergias o intolerancias.
        {hayDerivado ? " * Calculado de la sal." : ""}
      </p>

      <ChipsDeUna
        nombre="cafeina_quiere"
        titulo="Cafeína en carrera"
        valor={quiere}
        onCambio={(v) => {
          setQuiere(v);
          if (v !== "si") setProbada(null);
        }}
      />
      {quiere === "si" ? <ChipsDeUna nombre="cafeina_probada" titulo="¿Ya la has probado en entrenos?" valor={probada} onCambio={setProbada} /> : null}
      <p className="-mt-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Cafeína solo si ya la has probado en entrenos. Menores de 18, sin cafeína.</p>
    </section>
  );
}
