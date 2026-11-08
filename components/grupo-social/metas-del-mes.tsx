import {
  CLAVES_META,
  diaDelMes,
  nombreDelMes,
  resumenDelMesCerrado,
  vistaDeMetaMensual,
  type ClaveMeta,
  type FilaMetaMes,
  type VistaDeMetaMensual,
} from "@/lib/grupo-social/metas-mes";

import styles from "./metas-del-mes.module.css";

/**
 * LAS METAS DEL MES del grupo (fase 1 de `entrenos-online/docs/specs/grupo-social/metas-mensuales/DISENO.md`):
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
 * Server component sin estado; su lectura es `lib/grupo-social/metas-mes-lecturas.ts`.
 */

const COLOR_DE_PUNTO: Partial<Record<ClaveMeta, string>> = {
  natacion: "var(--color-discipline-natacion)",
  ciclismo: "var(--color-discipline-ciclismo)",
  carrera: "var(--color-discipline-carrera)",
};

function Barra({ v, etiqueta }: { v: VistaDeMetaMensual; etiqueta: string }) {
  return (
    <div
      className={styles.barra}
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v.relleno)}
      aria-valuetext={v.texto}
    >
      <span className={styles.relleno} style={{ width: `${v.relleno}%` }} />
      {v.marcaMeta != null && <span className={styles.marcaMeta} style={{ left: `${v.marcaMeta}%` }} aria-hidden />}
      {v.marcaRecord != null && <span className={styles.marcaRecord} style={{ left: `${v.marcaRecord}%` }} aria-hidden />}
    </div>
  );
}

function Estado({ v }: { v: VistaDeMetaMensual }) {
  if (v.recordBatido) return <span className={`${styles.pastilla} ${styles.pastillaRecord}`}>Récord del grupo ★</span>;
  if (v.alcanzada) return <span className={`${styles.pastilla} ${styles.pastillaOk}`}>Meta conseguida</span>;
  if (v.ritmo === "por_delante") return <span className={`${styles.pastilla} ${styles.pastillaOk}`}>Por delante</span>;
  if (v.ritmo === "al_ritmo") return <span className={styles.pastilla}>Al ritmo</span>;
  if (v.tipo === "sin_cifras") return <span className={styles.pastilla}>En marcha</span>;
  return null;
}

/** «0 km», «0,0 h», «0 sesiones»: nada aportado. */
function esCero(texto: string): boolean {
  return /^0(?:[.,]0+)?(?!\d)/.test(texto.trim());
}

function FilaDeDeporte({ v }: { v: VistaDeMetaMensual }) {
  const punto = COLOR_DE_PUNTO[v.clave];
  return (
    <li className={styles.dep}>
      <span className={styles.depNombre}>
        <span className={styles.punto} style={punto ? { background: punto } : undefined} aria-hidden />
        {v.nombre}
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
          <Estado v={v} />
        </span>
      )}
      {v.tipo === "barra" && <Barra v={v} etiqueta={`${v.nombre}: lo hecho por el grupo`} />}
      {/* Un «0 km» no se dice: la distancia de la base solo cuenta lo del reloj
          (intervals.icu) y el Total en horas también lo marcado a mano, así que
          «Tu parte: 0,8 h» junto a «Natación: 0 km» se contradecía (QA 8-nov, N-04).
          Positivo siempre: solo se enseña lo que sí aportó. */}
      {v.miParte && !esCero(v.miParte) && <span className={styles.depParte}>Tu parte: {v.miParte}</span>}
    </li>
  );
}

export function MetasDelMes({
  actual,
  cerrado,
  hoy,
}: {
  actual: readonly FilaMetaMes[];
  /** Los primeros días del mes: las metas del mes que acaba de cerrar. */
  cerrado: readonly FilaMetaMes[] | null;
  hoy: string;
}) {
  const vistas = CLAVES_META.map((c) => actual.find((f) => f.clave === c))
    .filter((f): f is FilaMetaMes => !!f)
    .map((f) => vistaDeMetaMensual(f, hoy));
  const resumen = cerrado ? resumenDelMesCerrado(cerrado) : null;
  if (vistas.length === 0 && !resumen) return null;

  const total = vistas.find((v) => v.clave === "total");
  const deportes = vistas.filter((v) => v.clave !== "total");
  const { dia, dias } = diaDelMes(hoy);
  const mes = nombreDelMes(hoy.slice(0, 7));
  const mesCerrado = cerrado?.[0] ? nombreDelMes(cerrado[0].mes) : null;

  return (
    <>
      {vistas.length > 0 && (
        <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-metas-mes">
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
                  <Estado v={total} />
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
                <div className={styles.cifraFila} aria-hidden>
                  <span className={styles.depNombre}>Total del grupo</span>
                  <Estado v={total} />
                </div>
              </>
            ))}
          {total?.miParte && (
            <div className={styles.parte}>
              <span>Tu parte</span>
              <strong>{total.miParte}</strong>
            </div>
          )}

          {deportes.length > 0 && (
            <ul className={styles.lista}>
              {deportes.map((v) => (
                <FilaDeDeporte key={v.clave} v={v} />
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
    </>
  );
}
