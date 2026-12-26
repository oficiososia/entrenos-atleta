"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";

import { EntradaDeTrazos, useEntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import {
  CLAVES_META,
  diaDelMes,
  historialDeMeta,
  MESES_DE_HISTORIAL,
  NOMBRE_DE_META,
  nombreDelMes,
  resumenDelMesCerrado,
  vistaDeMetaMensual,
  type ClaveMeta,
  type FilaDeHistorial,
  type FilaMetaMes,
  type VistaDeMetaMensual,
} from "@/lib/grupo-social/metas-mes";

import grupo from "./grupo.module.css";
import styles from "./metas-del-mes.module.css";

/**
 * LAS METAS DEL MES del grupo (`entrenos-online/docs/specs/grupo-social/metas-mensuales/DISENO.md`):
 * el Total en horas y una fila por deporte (nado km, bici h, carrera km, fuerza
 * sesiones), cada una con su barra cooperativa de DOS marcas —la meta (tinta) y
 * el récord del grupo (latón, con estrella)— y «Tu parte», que solo ves tú.
 *
 * Positivo siempre: el ritmo del mes dice «Por delante» o «Al ritmo» y nunca
 * «atrasado»; nada de «te faltan X», ni quién aporta más, ni cuántos suman. En
 * un grupo pequeño la base no manda cifras y solo se dice si se llegó
 * (`vistaDeMetaMensual`, tipo `sin_cifras`). Los primeros días del mes, debajo, el
 * resumen del mes cerrado («4 metas de 5»).
 *
 * Fase 2 (9-nov-2026):
 *  · CELEBRACIÓN EN VIVO al cruzar la meta o batir el récord: el sello se
 *    estampa UNA vez por meta y mes en este dispositivo (`localStorage`, solo
 *    comodidad: sin él se celebra cada vez y no pasa nada) y se anuncia a los
 *    lectores de pantalla. Con `prefers-reduced-motion`, sin movimiento. El
 *    push llega al día siguiente (cron del entrenador).
 *  · Tocar una meta abre su HOJA DE DETALLE: los últimos 6 meses con la misma
 *    escala, la meta, la estrella del récord y «Tu parte» (`historialDeMeta`).
 *
 * Sus lecturas son `lib/grupo-social/metas-mes-lecturas.ts` (`page.tsx` las pasa).
 */

const COLOR_DE_PUNTO: Partial<Record<ClaveMeta, string>> = {
  natacion: "var(--color-discipline-natacion)",
  ciclismo: "var(--color-discipline-ciclismo)",
  carrera: "var(--color-discipline-carrera)",
};

const CLAVE_CELEBRADAS = "nexo.grupo.metas-celebradas";

/** ¿Hay que estampar el sello (primera vez que se ve este hito en este dispositivo)? Lo apunta al verlo. */
function useEstreno(id: string | null): boolean {
  const [estreno, setEstreno] = useState(false);
  useEffect(() => {
    if (!id) return;
    let vistas: string[] = [];
    try {
      const crudo = window.localStorage.getItem(CLAVE_CELEBRADAS);
      const leidas: unknown = crudo ? JSON.parse(crudo) : [];
      vistas = Array.isArray(leidas) ? leidas.filter((x): x is string => typeof x === "string") : [];
    } catch {
      vistas = [];
    }
    if (vistas.includes(id)) return;
    // Solo existe en el cliente: la primera vez que este dispositivo ve el hito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstreno(true);
    try {
      window.localStorage.setItem(CLAVE_CELEBRADAS, JSON.stringify([...vistas, id].slice(-60)));
    } catch {
      /* sin almacenamiento: se celebra otra vez la próxima, sin más */
    }
  }, [id]);
  return estreno;
}

function Barra({ v, etiqueta }: { v: VistaDeMetaMensual; etiqueta: string }) {
  return (
    <span
      className={styles.barra}
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v.relleno)}
      aria-valuetext={v.texto}
    >
      <EntradaDeTrazos como="span" className={styles.relleno} style={{ width: `${v.relleno}%` }} />
      {v.marcaMeta != null && <span className={styles.marcaMeta} style={{ left: `${v.marcaMeta}%` }} aria-hidden />}
      {v.marcaRecord != null && <span className={styles.marcaRecord} style={{ left: `${v.marcaRecord}%` }} aria-hidden />}
    </span>
  );
}

/** La pastilla de estado; si la meta o el récord son nuevos en este dispositivo, el sello se estampa. */
function Estado({ v, mes, sinNeutro = false }: { v: VistaDeMetaMensual; mes: string; sinNeutro?: boolean }) {
  const hito = v.recordBatido ? "record" : v.alcanzada ? "meta" : null;
  const estreno = useEstreno(hito ? `${mes}:${v.clave}:${hito}` : null);
  const sello = estreno ? ` ${styles.sello}` : "";
  // La pastilla está escrita desde el principio; el sello se estampa encima solo si la animación va a correr.
  const estampa = useEntradaDeTrazos(estreno);
  const nombre = v.clave === "total" ? "el total del grupo" : v.nombre.toLowerCase();
  const anuncio = estreno ? (
    <span className="sr-only" role="status">
      {hito === "record" ? `¡Récord del grupo en ${nombre}!` : `¡Meta conseguida en ${nombre}!`}
    </span>
  ) : null;
  if (v.recordBatido)
    return (
      <span ref={estampa} className={`${styles.pastilla} ${styles.pastillaRecord}${sello}`} data-celebra={estreno || undefined}>
        Récord del grupo ★{anuncio}
      </span>
    );
  if (v.alcanzada)
    return (
      <span ref={estampa} className={`${styles.pastilla} ${styles.pastillaOk}${sello}`} data-celebra={estreno || undefined}>
        Meta conseguida{anuncio}
      </span>
    );
  if (v.ritmo === "por_delante") return <span className={`${styles.pastilla} ${styles.pastillaOk}`}>Por delante</span>;
  if (v.ritmo === "al_ritmo") return <span className={styles.pastilla}>Al ritmo</span>;
  // «En marcha» no informa repetido en cada deporte (B-06): solo lo dice el Total.
  if (v.tipo === "sin_cifras" && !sinNeutro) return <span className={styles.pastilla}>En marcha</span>;
  return null;
}

/** «0 km», «0,0 h», «0 sesiones»: nada aportado. */
function esCero(texto: string): boolean {
  return /^0(?:[.,]0+)?(?!\d)/.test(texto.trim());
}

function FilaDeDeporte({ v, mes, abrir }: { v: VistaDeMetaMensual; mes: string; abrir: (c: ClaveMeta) => void }) {
  const punto = COLOR_DE_PUNTO[v.clave];
  return (
    <li>
      <button type="button" className={styles.dep} onClick={() => abrir(v.clave)} aria-label={`${v.texto}. Ver los últimos meses`}>
        <span className={styles.depNombre}>
          <span className={styles.punto} style={punto ? { background: punto } : undefined} aria-hidden />
          {v.nombre}
          <ChevronRight className={styles.chevron} aria-hidden />
        </span>
        {v.tipo === "barra" ? (
          <span className={styles.depValor}>
            {v.hecho}
            <small>
              meta {v.objetivo}
              {v.record ? ` · récord ${v.record}` : ""}
            </small>
          </span>
        ) : (
          <span className={styles.depValor}>
            <Estado v={v} mes={mes} sinNeutro />
          </span>
        )}
        {v.tipo === "barra" && <Barra v={v} etiqueta={`${v.nombre}: lo hecho por el grupo`} />}
        {v.tipo === "barra" && (v.alcanzada || v.recordBatido) && (
          <span className={styles.depEstado}>
            <Estado v={v} mes={mes} />
          </span>
        )}
        {/* Un «0 km» no se dice (QA 8-nov, N-04): positivo siempre, solo lo que sí aportó. */}
        {v.miParte && !esCero(v.miParte) && <span className={styles.depParte}>Tu parte: {v.miParte}</span>}
      </button>
    </li>
  );
}

/** La hoja de detalle de una meta: los últimos meses, del más reciente al más antiguo. */
export function HojaDeHistorial({
  clave,
  historial,
  actual,
  hoy,
  onClose,
}: {
  clave: ClaveMeta | null;
  historial: readonly FilaDeHistorial[];
  actual: readonly FilaMetaMes[];
  hoy: string;
  onClose: () => void;
}) {
  // Al cerrar, `<Sheet>` deja quieto lo último que se vio mientras sale.
  const [ultima, setUltima] = useState<ClaveMeta | null>(clave);
  if (clave !== null && clave !== ultima) setUltima(clave);
  const c = clave ?? ultima;
  const meses = c ? historialDeMeta(historial, actual.find((f) => f.clave === c) ?? null, c, hoy) : [];
  const nombre = c ? NOMBRE_DE_META[c] : "Meta";
  return (
    <Sheet open={clave !== null} onClose={onClose} label={`${nombre}: últimos ${MESES_DE_HISTORIAL} meses`}>
      <SheetTitulo>{nombre}</SheetTitulo>
      <p className={styles.hojaSub}>Últimos {MESES_DE_HISTORIAL} meses del grupo</p>
      <ol className={styles.historial}>
        {meses.map((m) => (
          <li key={m.mes} className={styles.hMes} aria-label={m.texto}>
            <span className={styles.hCabeza} aria-hidden>
              <span className={styles.hNombre}>
                {m.nombre[0]!.toUpperCase() + m.nombre.slice(1)}
                {m.actual ? <small> · en curso</small> : null}
              </span>
              <span className={styles.hValor}>
                {m.recordBatido ? <span className={styles.hEstrella}>★ </span> : null}
                {m.tipo === "barra" ? (
                  <>
                    {m.hecho}
                    <small> de {m.objetivo}</small>
                  </>
                ) : m.alcanzada ? (
                  "Meta conseguida"
                ) : m.tipo === "sin_meta" ? (
                  <small>Sin meta</small>
                ) : (
                  // Un guion no decía nada (B-07); «En marcha» tampoco, en el sitio de una cifra
                  // (23-dic-2026): grupo pequeño, la base no da cifras de este mes.
                  <small>{m.actual ? "Sin cifras" : "Cerrado"}</small>
                )}
              </span>
            </span>
            {m.tipo === "barra" && (
              <span className={`${styles.barra} ${styles.hBarra}`} aria-hidden>
                <EntradaDeTrazos como="span" className={`${styles.relleno} ${m.alcanzada ? styles.hRellenoOk : ""}`} style={{ width: `${m.relleno}%` }} />
                {m.marcaMeta != null && <span className={styles.marcaMeta} style={{ left: `${m.marcaMeta}%` }} />}
              </span>
            )}
            {m.miParte && !esCero(m.miParte) && (
              <span className={styles.depParte} aria-hidden>
                Tu parte: {m.miParte}
              </span>
            )}
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

export function MetasDelMes({
  actual,
  cerrado,
  historial = [],
  hoy,
}: {
  actual: readonly FilaMetaMes[];
  /** Los primeros días del mes: las metas del mes que acaba de cerrar. */
  cerrado: readonly FilaMetaMes[] | null;
  /** Los meses anteriores (`grupo_metas_historial`); sin él, la hoja enseña solo el mes en curso. */
  historial?: readonly FilaDeHistorial[];
  hoy: string;
}) {
  const [abierta, setAbierta] = useState<ClaveMeta | null>(null);
  const vistas = CLAVES_META.map((c) => actual.find((f) => f.clave === c))
    .filter((f): f is FilaMetaMes => !!f)
    .map((f) => vistaDeMetaMensual(f, hoy));
  const resumen = cerrado ? resumenDelMesCerrado(cerrado) : null;
  if (vistas.length === 0 && !resumen) return null;

  const total = vistas.find((v) => v.clave === "total");
  const deportes = vistas.filter((v) => v.clave !== "total");
  const { dia, dias } = diaDelMes(hoy);
  const mesClave = hoy.slice(0, 7);
  const mes = nombreDelMes(mesClave);
  const mesCerrado = cerrado?.[0] ? nombreDelMes(cerrado[0].mes) : null;

  return (
    <>
      {vistas.length > 0 && (
        <section className={`vidrio concentrica ${grupo.tarjeta}`} aria-labelledby="grupo-metas-mes">
          <h2 id="grupo-metas-mes" className="rotulo">
            Metas de {mes} · día {dia} de {dias}
          </h2>

          {total &&
            (total.tipo === "barra" ? (
              <>
                <div className={styles.cifraFila}>
                  <span className={styles.cifra}>
                    {total.hecho?.replace(/ h$/, "")}
                    <span className={styles.cifraDe}>de {total.objetivo}</span>
                  </span>
                  <Estado v={total} mes={mesClave} />
                </div>
                <Barra v={total} etiqueta="Total del grupo: lo hecho" />
                <div className={styles.leyenda}>
                  <span>Total del grupo</span>
                  <span>
                    Meta {total.objetivo}
                    {total.record ? ` · Récord ${total.record}` : ""}
                  </span>
                </div>
              </>
            ) : (
              <>
                <p className="sr-only">{total.texto}</p>
                <div className={styles.cifraFila}>
                  <span className={styles.depNombre} aria-hidden>
                    Total del grupo
                  </span>
                  <Estado v={total} mes={mesClave} />
                </div>
              </>
            ))}
          {total?.miParte && (
            <div className={styles.parte}>
              <span>Tu parte</span>
              <strong>{total.miParte}</strong>
            </div>
          )}
          {total && (
            // El botón compacto del sistema (40 + diana), secundario (B-06).
            <Button variant="outline" size="sm" className={styles.verMeses} onClick={() => setAbierta("total")}>
              Ver los últimos meses
              <ChevronRight className={styles.verMesesIcono} aria-hidden />
            </Button>
          )}

          {deportes.length > 0 && (
            <ul className={styles.lista}>
              {deportes.map((v) => (
                <FilaDeDeporte key={v.clave} v={v} mes={mesClave} abrir={setAbierta} />
              ))}
            </ul>
          )}
        </section>
      )}

      {resumen && mesCerrado && (
        <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-metas-cerrado">
          <h2 id="grupo-metas-cerrado" className="rotulo">
            {mesCerrado[0]!.toUpperCase() + mesCerrado.slice(1)} · cerrado
          </h2>
          <p className={styles.titulo}>
            {resumen.conseguidas} {resumen.conseguidas === 1 ? "meta" : "metas"} de {resumen.total}
            {resumen.record ? " y récord del grupo" : ""}
          </p>
        </section>
      )}

      <HojaDeHistorial clave={abierta} historial={historial} actual={actual} hoy={hoy} onClose={() => setAbierta(null)} />
    </>
  );
}
