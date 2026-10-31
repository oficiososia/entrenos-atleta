import { saveMananaSiguiente } from "@/app/(app)/actions";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import type { MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import type { TarjetaDeLesion } from "@/lib/lesiones/para-el-atleta";

import styles from "./lesiones.module.css";

/**
 * «Tu lesión» en la pantalla de inicio (decisión 12a): solo los DATOS de la
 * tarjeta (`tarjetasDeLesiones`, el espejo), de TÚ y sin textos explicativos.
 * Debajo, la pregunta de la mañana siguiente por cada sesión de ayer en la que
 * apuntó dolor (`sesionesParaLaMananaSiguiente`).
 *
 * Sin la migración de lesiones, o sin lesión abierta, no pinta nada. Si la
 * lectura FALLA lo dice: no se hace pasar por «no tienes lesión».
 */
export function TuLesion({
  lectura,
  mananas,
}: {
  lectura: MiLesionLeida;
  /** Las sesiones de ayer por las que preguntar, con su título. */
  mananas: readonly { id: string; titulo: string }[];
}) {
  if (lectura.estado === "sin-migracion") return null;
  if (lectura.estado === "error") return <LecturaFallida titulo="No hemos podido leer tu lesión" />;
  if (lectura.tarjetas.length === 0) return null;

  return (
    <div className={styles.lesiones}>
      {lectura.tarjetas.map((t, i) => (
        <Tarjeta key={t.id} t={t} mananas={i === 0 ? mananas : []} />
      ))}
    </div>
  );
}

function Tarjeta({ t, mananas }: { t: TarjetaDeLesion; mananas: readonly { id: string; titulo: string }[] }) {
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
      </div>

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
