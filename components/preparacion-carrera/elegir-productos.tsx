"use client";

import { useMemo, useState } from "react";

import { casillaClassName } from "@/components/ui/casilla";
import { Icon } from "@/components/ui/icon";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { DibujoDelProducto } from "@/components/preparacion-carrera/dibujo-del-producto";
import { CAMPO_PRODUCTOS, ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { gamaDeLaMarca, productosDeLaGama, type GamaDeLaMarca } from "@/lib/preparacion-carrera/gama-de-la-marca";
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
import {
  cifrasCortas,
  COLOR_NEUTRO,
  colorDeLaVariante,
  etiquetaDelSabor,
  marcaTrasElegir,
  marcasDelCatalogo,
  nombreDeLaVariante,
  textoDeLosSabores,
  variantesQueCasan,
  type ProductoDeLaMarca,
} from "@/lib/preparacion-carrera/productos-variantes";
import { cn } from "@/lib/utils";

/**
 * LO QUE VAS A TOMAR EN CARRERA (NUTRICION-TOMAS.md §4): el selector de
 * productos del formulario de «Preparar una carrera» y de la página pública
 * (apagada), pensado para el móvil. El mismo contrato que el selector del
 * entrenador (`components/competiciones/productos-elegidos.tsx`, entrenos-online):
 *   · el CATÁLOGO por MARCA → PRODUCTO → SABOR (decisión del dueño, 29-nov;
 *     `marcasDelCatalogo` de `lib/preparacion-carrera/productos-variantes.ts`,
 *     el mismo árbol que el del entrenador): el sabor solo se pregunta si el
 *     producto tiene variantes con cifras distintas; buscar es el atajo
 *     (`variantesQueCasan`). Cada producto con NUESTRO dibujo
 *     (`DibujoDelProducto`: por tipo y en el color del sabor, nunca la foto
 *     de la marca). «Sin verificar» marcado; uno sin verificar se puede pasar a
 *     ENTRADA LIBRE con su nombre puesto («Escribir las cifras de mi paquete»):
 *     cuentan las cifras de SU envase;
 *   · «Uno que no está»: tipo, nombre (≤ 40, opcional), hidratos (obligatorio),
 *     cafeína y sodio, POR UNIDAD;
 *   · la cafeína en carrera (sí / no) y, solo con «sí», si ya la ha probado.
 * Dentro de una marca, lo primero es «Me da igual: cuádramelo con productos de
 * <marca>» (6-dic, el dueño; `gama-de-la-marca.ts`): no es un campo nuevo, se
 * traduce a la MISMA lista de `{ ref }` que lee el motor (un gel sin cafeína y,
 * solo con la cafeína en «sí» y probada, uno con cafeína), y la lista enseña cuáles.
 * Hasta 6. La lista viaja en el campo oculto `productos` (JSON) y se valida
 * con `validarProductosElegidos`, la MISMA regla que el servidor y la base: lo
 * que esa función no acepta no entra en la lista. Va dentro del `<form>` de
 * quien la usa (`preguntas-del-informe.tsx`).
 */

const TIPO: Record<TipoDeProducto, string> = { gel: "Gel", bebida: "Bebida", barrita: "Barrita", gominola: "Gominolas" };

const coma = (x: number) => x.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const unidad = (p: Pick<ProductoDeNutricion, "unidad_ml" | "unidad_g">) => (p.unidad_ml ? `${coma(p.unidad_ml)} ml` : p.unidad_g ? `${coma(p.unidad_g)} g` : null);

/** «Marca · Producto · sabor · 60 ml»: lo que se lee en la lista. */
const nombreDelCatalogo = (p: ProductoDeNutricion) => [nombreDeLaVariante(p), unidad(p)].filter(Boolean).join(" · ");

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

const PEQUENO = "text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]";
const FILA = "flex min-h-11 w-full items-center gap-3 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-left pulsable disabled:opacity-50";

/**
 * Lo que lee el ATLETA de un producto cuyas cifras no tenemos confirmadas (juicio 29-nov
 * #10): ni «sin verificar» (un estado interno del catálogo que, al lado de una marca, se
 * lee como un juicio sobre el producto) ni ⚠. Lenguaje llano: POR QUÉ se piden (no la
 * tenemos comprobada), qué hacer y que hasta entonces no cuenta (1-dic, el dueño).
 */
export const NO_CUENTA_SIN_TUS_CIFRAS = "no tengo comprobada su dosis: cópiala del paquete para que cuente en tu plan";

/** Lo mismo, con el producto ya elegido (frase entera, junto al botón para escribirlas). */
export const DOSIS_SIN_COMPROBAR = "No tengo comprobada la dosis de este producto: cópiala del paquete. Hasta entonces no cuenta en tu plan.";

/** Lo que se lee de una variante: tipo y cifras por unidad; si no cuenta, por qué en llano. */
function DetalleDeLaVariante({ p, conSabores = true }: { p: ProductoDeNutricion; conSabores?: boolean }) {
  const sabores = conSabores && !p.sabor && (p.sabores?.length ?? 0) > 1 ? textoDeLosSabores(p) : null;
  return (
    <span className={cn(PEQUENO, "block")}>
      {[TIPO[p.tipo], unidad(p), cifrasCortas(p), sabores].filter(Boolean).join(" · ")}
      {p.verificado ? null : <span className="font-semibold text-[color:var(--color-fg)]"> · {NO_CUENTA_SIN_TUS_CIFRAS}</span>}
    </span>
  );
}

/** Marca → producto → sabor, con la búsqueda de atajo. Elegir uno deja en SU marca (`marcaTrasElegir`): «‹ Elegir otra marca» vuelve. */
export function ElegirDelCatalogo({
  catalogo,
  elegidos,
  elegir,
  cuadrar,
  inicial,
}: {
  catalogo: readonly ProductoDeNutricion[];
  elegidos: ReadonlySet<string>;
  elegir: (p: ProductoDeNutricion) => void;
  /** «Me da igual: cuádramelo con productos de <marca>»: sin ella, la opción no sale. */
  cuadrar?: (g: GamaDeLaMarca) => void;
  /** Dónde empieza (las pruebas pintan cada paso sin tocar). */
  inicial?: { busca?: string; marca?: string; producto?: string };
}) {
  const [busca, setBusca] = useState(inicial?.busca ?? "");
  const [marca, setMarca] = useState<string | null>(inicial?.marca ?? null);
  const [producto, setProducto] = useState<string | null>(inicial?.producto ?? null);
  const arbol = useMemo(() => marcasDelCatalogo(catalogo), [catalogo]);
  const deLaMarca = arbol.find((m) => m.marca === marca) ?? null;
  const elProducto = deLaMarca?.productos.find((p) => p.clave === producto) ?? null;
  const libre = (p: ProductoDeNutricion) => !elegidos.has(p.id.toLowerCase());
  // Tras elegir, en su marca (el segundo gel de la misma, sin volver a abrirla); en las marcas si ya no queda nada de ella.
  const tomar = (p: ProductoDeNutricion) => {
    elegir(p);
    setBusca("");
    setMarca(marcaTrasElegir(arbol, elegidos, p));
    setProducto(null);
  };
  const tocarProducto = (p: ProductoDeLaMarca) => (p.preguntarSabor ? setProducto(p.clave) : tomar(p.unica));
  const casan = busca.trim() ? variantesQueCasan(catalogo, busca).filter(libre) : [];
  const gama = cuadrar && deLaMarca ? gamaDeLaMarca(catalogo, deLaMarca.marca) : null;

  return (
    <div className="grid gap-2">
      <input
        type="search"
        className={inputClassName}
        value={busca}
        onChange={(ev) => setBusca(ev.currentTarget.value)}
        onKeyDown={(ev) => {
          // Intro busca; no envía el formulario de fuera.
          if (ev.key === "Enter") ev.preventDefault();
        }}
        placeholder="Buscar marca, producto o sabor"
        aria-label="Buscar en el catálogo"
        autoComplete="off"
      />
      {busca.trim() ? (
        <ul className="grid gap-1.5" aria-label="Lo que casa">
          {casan.length === 0 ? <li className={PEQUENO}>Nada.</li> : null}
          {casan.map((p) => (
            <li key={p.id}>
              <button type="button" className={FILA} onClick={() => tomar(p)}>
                <DibujoDelProducto tipo={p.tipo} color={colorDeLaVariante(p)} tamano={32} />
                <span className="grid min-w-0">
                  <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">{nombreDeLaVariante(p)}</span>
                  <DetalleDeLaVariante p={p} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {marca ? (
            <nav aria-label="Dónde estás" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={casillaClassName(false)}
                onClick={() => {
                  setMarca(null);
                  setProducto(null);
                }}
              >
                ‹ Elegir otra marca
              </button>
              {elProducto ? (
                <button type="button" className={casillaClassName(false)} onClick={() => setProducto(null)}>
                  ‹ {marca}
                </button>
              ) : null}
            </nav>
          ) : null}
          {!deLaMarca ? (
            <ul className="grid grid-cols-3 gap-2" aria-label="Marcas">
              {arbol.map((m) => {
                const primero = m.productos[0]!.unica;
                return (
                  <li key={m.marca}>
                    <button
                      type="button"
                      disabled={!m.productos.some((p) => p.variantes.some(libre))}
                      onClick={() => setMarca(m.marca)}
                      className="flex h-full min-h-24 w-full flex-col items-center justify-center gap-1 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2 text-center pulsable disabled:opacity-50"
                    >
                      <DibujoDelProducto tipo={primero.tipo} color={colorDeLaVariante(primero)} marca={m.marca} tamano={44} />
                      <span className="text-[length:var(--fs-4)] leading-tight font-semibold break-words text-[color:var(--color-fg)]">{m.marca}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !elProducto ? (
            <ul className="grid gap-1.5" aria-label={`Productos de ${deLaMarca.marca}`}>
              {gama && cuadrar ? (
                <li>
                  <button
                    type="button"
                    className={cn(FILA, "border-[color:var(--color-fg-subtle)]")}
                    onClick={() => {
                      cuadrar(gama);
                      setMarca(null);
                      setProducto(null);
                    }}
                  >
                    <DibujoDelProducto tipo="gel" color={colorDeLaVariante(gama.sinCafeina)} marca={deLaMarca.marca} tamano={32} />
                    <span className="grid min-w-0 flex-1">
                      <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">Me da igual: cuádramelo con productos de {deLaMarca.marca}</span>
                      <span className={PEQUENO}>Elijo yo sus geles para tu plan.</span>
                    </span>
                  </button>
                </li>
              ) : null}
              {deLaMarca.productos.map((p) => (
                <li key={p.clave}>
                  <button type="button" className={FILA} disabled={!p.variantes.some(libre)} onClick={() => tocarProducto(p)}>
                    <DibujoDelProducto tipo={p.tipo} color={colorDeLaVariante(p.unica)} tamano={32} />
                    <span className="grid min-w-0 flex-1">
                      <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">{p.producto}</span>
                      {p.preguntarSabor ? <span className={PEQUENO}>{`${TIPO[p.tipo]} · ${p.variantes.length} sabores`}</span> : <DetalleDeLaVariante p={p.unica} />}
                    </span>
                    {p.preguntarSabor ? <span aria-hidden className="text-[color:var(--color-fg-muted)]">›</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="grid gap-1.5" aria-label={`Sabores de ${elProducto.producto}`}>
              {elProducto.variantes.map((v) => (
                <li key={v.id}>
                  <button type="button" className={FILA} disabled={!libre(v)} onClick={() => tomar(v)}>
                    <DibujoDelProducto tipo={v.tipo} color={colorDeLaVariante(v)} tamano={32} />
                    <span className="grid min-w-0">
                      <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">{etiquetaDelSabor(v) ?? v.nombre}</span>
                      <DetalleDeLaVariante p={v} conSabores={false} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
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

export function ElegirProductos({
  catalogo,
  error,
  conTitulo = true,
}: {
  catalogo: readonly ProductoDeNutricion[] | null;
  error?: string;
  /** `false` dentro de un plegable que ya lo titula (el formulario público): el título queda solo para el lector de pantalla. */
  conTitulo?: boolean;
}) {
  const [lista, setLista] = useState<ProductoElegido[]>([]);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [errores, setErrores] = useState<ErroresDelBorrador>({});
  const [quiere, setQuiere] = useState<string | null>(null);
  const [probada, setProbada] = useState<string | null>(null);
  /** «Cuádramelo con <marca>»: la gama elegida; sus productos se añaden a la lista al enviar (`productosDeLaGama`). */
  const [gama, setGama] = useState<GamaDeLaMarca | null>(null);

  const porId = useMemo(() => new Map((catalogo ?? []).map((p) => [p.id.toLowerCase(), p])), [catalogo]);
  const elegidos = new Set(lista.filter(esDelCatalogo).map((e) => e.ref.toLowerCase()));
  // Lo que va al motor: la lista y, detrás, la gama de la marca (sin repetir y hasta 6), validado con la regla de la base.
  const deLaGama = gama ? productosDeLaGama(gama, { quiere, probada }).filter((p) => !elegidos.has(p.id.toLowerCase())) : [];
  const conLaGama = [...lista, ...deLaGama.map((p) => ({ ref: p.id }))].slice(0, MAX_PRODUCTOS_ELEGIDOS);
  const alMotor = validarProductosElegidos(conLaGama) ? conLaGama : lista;
  const lleno = alMotor.length >= MAX_PRODUCTOS_ELEGIDOS;
  const fechas = (catalogo ?? []).map((p) => p.verificado_at).sort();
  const hayDerivado = lista.some((e) => esDelCatalogo(e) && porId.get(e.ref.toLowerCase())?.sodio_origen === "derivado_de_sal");

  /** Solo entra lo que acepta `validarProductosElegidos` (la regla del servidor y de la base). */
  const poner = (nueva: ProductoElegido[]): boolean => {
    if (!validarProductosElegidos(nueva)) return false;
    setLista(nueva);
    return true;
  };

  const anadirDelCatalogo = (id: string) => {
    if (lleno) return;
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
      <input type="hidden" name={CAMPO_PRODUCTOS} value={alMotor.length > 0 ? JSON.stringify(alMotor) : ""} />
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="pc-productos" className={conTitulo ? etiquetaClassName : "sr-only"}>
          Lo que vas a tomar en carrera (opcional)
        </h2>
        <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] tabular-nums">
          {alMotor.length}/{MAX_PRODUCTOS_ELEGIDOS}
        </span>
      </div>

      {gama ? (
        <div className="flex items-start gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2 pr-1 pl-3" data-gama={gama.marca}>
          <DibujoDelProducto tipo="gel" color={colorDeLaVariante(gama.sinCafeina)} tamano={32} className="mt-0.5" />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">Productos de {gama.marca}: te los cuadro yo</span>
            {productosDeLaGama(gama, { quiere, probada }).map((p) => (
              <span key={p.id} className={cn(PEQUENO, "block")}>
                {`${nombreDeLaVariante({ ...p, marca: null })}: ${cifrasCortas(p)}`}
              </span>
            ))}
            {gama.conCafeina && !(quiere === "si" && probada === "si") ? <span className={cn(PEQUENO, "block")}>Con cafeína, solo si me dices abajo que sí y que ya la has probado.</span> : null}
          </div>
          <button type="button" onClick={() => setGama(null)} aria-label={`Quitar los productos de ${gama.marca}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full pulsable">
            <Icon name="cerrar" className="size-5" aria-hidden />
          </button>
        </div>
      ) : null}

      {lista.length > 0 ? (
        <ul className="grid gap-2" aria-label="Tus productos">
          {lista.map((e, i) => {
            const p = esDelCatalogo(e) ? porId.get(e.ref.toLowerCase()) : null;
            const l = esDelCatalogo(e) ? null : e.libre;
            const quitar = () => setLista(lista.filter((_, j) => j !== i));
            return (
              <li key={esDelCatalogo(e) ? e.ref : `libre-${i}`} className="flex items-start gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2 pr-1 pl-3">
                <DibujoDelProducto tipo={p?.tipo ?? l?.tipo ?? "gel"} color={p ? colorDeLaVariante(p) : COLOR_NEUTRO} tamano={32} className="mt-0.5" />
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-[length:var(--fs-4-5)] leading-snug font-semibold break-words text-[color:var(--color-fg)]">
                    {p ? nombreDelCatalogo(p) : l ? `${l.nombre ?? TIPO[l.tipo]} · escrito por ti` : "Producto que ya no está en el catálogo"}
                  </span>
                  {p ? (
                    <span className={PEQUENO}>{[cifrasCortas(p), !p.sabor && (p.sabores?.length ?? 0) > 1 ? textoDeLosSabores(p) : null].filter(Boolean).join(" · ")}</span>
                  ) : l ? (
                    <span className={PEQUENO}>{cifrasCortas({ ...l, sodio_origen: l.sodio_mg === null ? "sin_dato" : "etiqueta" })}</span>
                  ) : null}
                  {p && !p.verificado ? (
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">{DOSIS_SIN_COMPROBAR}</span>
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
                <button type="button" onClick={quitar} aria-label={`Quitar ${p ? nombreDeLaVariante(p) : (l?.nombre ?? "este producto")}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full pulsable">
                  <Icon name="cerrar" className="size-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {catalogo && catalogo.length > 0 && !lleno && !borrador ? <ElegirDelCatalogo catalogo={catalogo} elegidos={elegidos} elegir={(x) => anadirDelCatalogo(x.id)} cuadrar={gama ? undefined : setGama} /> : null}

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
        <p role="alert" data-error className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      ) : null}

      <p className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">
        Las cifras de cada producto son las de su envase o su fabricante{fechas.length > 0 ? ` a ${fmtFecha(fechas[fechas.length - 1]!, true, false)}` : ""}. Comprueba la etiqueta del tuyo y sus ingredientes, sobre todo si tienes alergias o intolerancias.
        {hayDerivado ? " ≈ Sodio calculado de la sal." : ""}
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
