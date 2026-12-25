import type { CalendarDay } from "@/lib/athlete/calendar";
import { diasDeLaSemana, lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import {
  cumplidoPorDeporte,
  resumenDeLaSemana,
  semanaIso,
  type LecturaDeForma,
} from "@/lib/athlete/semana-del-calendario";
import type { ResumenDelDia } from "@/lib/meteo/resumen-del-dia";

import { Dia } from "./dias";
import { rangoDeLaSemana } from "./fecha";
import { WEEKDAYS } from "./labels";
import { SemanaPasada } from "./semana-pasada";
import { Volumen, rangoParaElReloj } from "./vista-semana";
import styles from "./agenda.module.css";
import semanas from "./semanas.module.css";

/**
 * La semana en el modo SEMANA de la agenda (dirección A del mockup): debajo de
 * la fila de la semana, el volumen (hecho de lo planificado, por deporte, con
 * «Descargar para mi reloj» o «Enviar la semana al reloj»), los siete días con
 * su tiempo y sus sesiones (`Dia`, el mismo renglón de siempre: plan frente a
 * hecho y la previsualización) y, en la de hoy, «La semana pasada».
 *
 * Lo pinta el servidor para cada semana del mes y la agenda enseña la del día
 * elegido: pasar del mes a la semana no pide nada.
 */
export function SemanaDeLaAgenda({
  lunes,
  days,
  hoy,
  forma,
  tiempo,
  relojAutomatico,
  vacio,
}: {
  lunes: string;
  days: ReadonlyMap<string, CalendarDay>;
  hoy: string;
  forma: LecturaDeForma;
  tiempo: Readonly<Record<string, ResumenDelDia>>;
  relojAutomatico: boolean;
  /** El aviso de semana vacía, en el sitio del volumen. */
  vacio: React.ReactNode;
}) {
  const dias = diasDeLaSemana(lunes);
  const resumen = resumenDeLaSemana(dias, days, hoy, forma);
  const lunesDeHoy = lunesDe(hoy);
  const anterior = sumarDias(lunes, -7);
  const enCurso = lunes === lunesDeHoy;
  const titulo = enCurso
    ? "Esta semana"
    : anterior === lunesDeHoy
      ? "La semana que viene"
      : sumarDias(lunes, 7) === lunesDeHoy
        ? "La semana pasada"
        : `Semana ${resumen.numero ?? semanaIso(lunes)}`;
  const pasada = enCurso ? cumplidoPorDeporte(resumenDeLaSemana(diasDeLaSemana(anterior), days, hoy, forma)) : null;
  const id = `agenda-semana-${lunes}`;
  return (
    <section className={styles.semana} aria-labelledby={id}>
      <div className={styles.secCabecera}>
        <h2 id={id} className={styles.secTitulo}>
          {enCurso ? <em>{titulo}</em> : titulo}
        </h2>
        <span className={styles.secRango}>{rangoDeLaSemana(lunes, dias[6])}</span>
      </div>
      <div className={styles.semanaPila}>
        {vacio ?? <Volumen r={resumen} alReloj={rangoParaElReloj(dias, days, hoy)} relojAutomatico={relojAutomatico} />}
        <ol className={`vidrio ${semanas.listaDias}`} data-lista-semana="">
          {dias.map((date, i) => (
            <Dia
              key={date}
              date={date}
              weekday={WEEKDAYS[i]}
              day={days.get(date)}
              isToday={date === hoy}
              tiempo={tiempo[date] ?? null}
            />
          ))}
        </ol>
        {pasada ? <SemanaPasada deportes={pasada} /> : null}
      </div>
    </section>
  );
}
