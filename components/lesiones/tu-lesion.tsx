import { saveMananaSiguiente, saveMeHeRecuperado } from "@/app/(app)/actions";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import type { MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { Button } from "@/components/ui/button";
import type { MiReporte, TarjetaDeLesion } from "@/lib/lesiones/para-el-atleta";
import { datosDelResumen, rangoDeLaSemana, resumenDeDolor } from "@/lib/lesiones/resumen-de-dolor";

import styles from "./lesiones.module.css";

/**
 * «Tu lesión» en la pantalla de inicio (decisión 12a): solo los DATOS de la
 * tarjeta (`tarjetasDeLesiones`, el espejo), de TÚ y sin textos explicativos.
 * Debajo, la pregunta de la mañana siguiente por cada sesión de ayer en la que
 * apuntó dolor (`sesionesParaLaMananaSiguiente`). Y, por lesión (decisiones
 * del 12-nov): el resumen de su semana de dolor (`resumen-de-dolor.ts`) y «Me
 * he recuperado» — la lesión sigue abierta hasta que su entrenador lo
 * confirme; mientras, «Esperando a tu entrenador» con «Deshacer», o su «Aún
 * no» con la opción de volver a pedirlo. Tras el alta, «Alta confirmada».
 *
 * Sin la migración de lesiones, o sin lesión abierta, no pinta nada. Si la
 * lectura FALLA lo dice: no se hace pasar por «no tienes lesión».
 */
export function TuLesion({
  lectura,
  mananas,
  hoy,
}: {
  lectura: MiLesionLeida;
  /** Hoy (`todayIso()`), para la semana que se resume. */
  hoy: string;
  /** Las sesiones de ayer por las que preguntar, con su título. */
  mananas: readonly { id: string; titulo: string }[];
}) {
  if (lectura.estado === "sin-migracion") return null;
  if (lectura.estado === "error") return <LecturaFallida titulo="No hemos podido leer tu lesión" />;
  if (lectura.tarjetas.length === 0 && lectura.altas.length === 0) return null;

  return (
    <div className={styles.lesiones}>
      {lectura.tarjetas.map((t, i) => (
        <Tarjeta key={t.id} t={t} mananas={i === 0 ? mananas : []} reportes={lectura.reportes} hoy={hoy} />
      ))}
      {lectura.altas.map((a) => (
        <section key={a.id} className={styles.card} aria-label="Lesión cerrada">
          <div className={styles.head}>
            <h2 className={styles.title}>{a.zona}</h2>
            <span className={styles.alta}>{a.texto}</span>
          </div>
        </section>
      ))}
    </div>
  );
}

function Tarjeta({
  t,
  mananas,
  reportes,
  hoy,
}: {
  t: TarjetaDeLesion;
  mananas: readonly { id: string; titulo: string }[];
  reportes: readonly MiReporte[];
  hoy: string;
}) {
  const resumen = resumenDeDolor(
    reportes.filter((r) => r.injury_id === t.id),
    hoy,
  );
  return (
    <section className={styles.card} aria-label="Tu lesión">
      <div className={styles.head}>
        <h2 className={styles.title}>{t.zona}</h2>
        {t.etapa && <span className={styles.etapa}>{t.etapa}</span>}
      </div>
      {t.titulo && <p className={styles.valor}>{t.titulo}</p>}

      <div className={styles.datos}>
        {t.noPuedes.length > 0 && (
          <Lista label="No puedes" items={t.noPuedes} />
        )}
        {t.mejorEvita.length > 0 && (
          <Lista label="Mejor evita" items={t.mejorEvita} />
        )}
        {t.siVaBien && <p className={styles.valor}>{t.siVaBien}</p>}
        {t.criterio && <Dato label="Para pasar" valor={t.criterio} />}
        {t.nota && <Dato label="Tu entrenador" valor={t.nota} />}
        {resumen && (
          <div className={styles.dato} data-resumen-dolor>
            <span className={styles.label}>Dolor · {rangoDeLaSemana(resumen.semana)}</span>
            <ul className={styles.cifras}>
              {datosDelResumen(resumen).map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <AssignmentActionForm
        action={saveMeHeRecuperado}
        successMessage={t.recuperacion === "pedida" ? "Hecho" : "Se lo hemos dicho a tu entrenador"}
        className={styles.recuperacion}
      >
        <input type="hidden" name="injury" value={t.id} />
        {t.recuperacion === "pedida" ? (
          <>
            <p className={styles.estadoRecuperacion} data-recuperacion="pedida">
              Me he recuperado · esperando a tu entrenador
            </p>
            <input type="hidden" name="si" value="0" />
            <Button type="submit" variant="tertiary" size="sm">
              Deshacer
            </Button>
          </>
        ) : (
          <>
            {t.recuperacion === "aun_no" && (
              <p className={styles.estadoRecuperacion} data-recuperacion="aun_no">
                Tu entrenador aún no la da por cerrada
              </p>
            )}
            <input type="hidden" name="si" value="1" />
            <Button type="submit" variant="outline" size="grande">
              Me he recuperado
            </Button>
          </>
        )}
      </AssignmentActionForm>

      {mananas.map((m) => (
        <AssignmentActionForm key={m.id} action={saveMananaSiguiente} successMessage="Apuntado" className={styles.manana}>
          <input type="hidden" name="id" value={m.id} />
          <p className={styles.pregunta}>
            ¿Esta mañana, como siempre?
            {mananas.length > 1 && <span className={styles.sesion}> · {m.titulo}</span>}
          </p>
          <div className={styles.botones}>
            <button type="submit" name="como_siempre" value="si" className={`pulsable ${styles.boton}`}>
              Sí
            </button>
            <button type="submit" name="como_siempre" value="no" className={`pulsable ${styles.boton}`}>
              No
            </button>
          </div>
        </AssignmentActionForm>
      ))}
    </section>
  );
}

function Lista({ label, items }: { label: string; items: readonly string[] }) {
  return (
    <div className={styles.dato}>
      <span className={styles.label}>{label}</span>
      <ul className={styles.lista}>
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <div className={styles.dato}>
      <span className={styles.label}>{label}</span>
      <p className={styles.valor}>{valor}</p>
    </div>
  );
}
