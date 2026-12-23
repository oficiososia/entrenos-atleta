import Link from "next/link";
import { CalendarCheck2, CalendarX2 } from "lucide-react";

import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import { AvisoDeSemana } from "./aviso-de-semana";
import { hrefDia, hrefSemanaDeLaAgenda } from "./agenda-url";
import { fechaCorta } from "./fecha";
import { MONTH_NAMES } from "./labels";
import styles from "./calendario.module.css";

/**
 * Mes (o semana) sin nada que enseñar. Son DOS situaciones distintas que
 * durante mucho tiempo se contaron como una: a un atleta con el plan entero
 * montado —pero que arranca en septiembre— se le decía en agosto que su
 * entrenador no había programado nada. Si hay entrenos por delante se dice
 * CUÁNDO y se ofrece el salto a ese día, que además le ahorra ir pinchando la
 * flecha a ciegas.
 *
 * No va en lugar de los días: la rejilla se sigue viendo entera, con hoy
 * marcado. En el mes va debajo del día elegido; en la semana, en el sitio del
 * volumen (que vacío solo repetía «Sin sesiones»).
 *
 * Sale de la antigua `calendario/page.tsx` (agenda del 23-dic-2026): los
 * saltos llevan ahora a la agenda con ese día elegido.
 */
export async function PlanVacio({
  periodo,
  ultimoDia,
  year,
  saltoA,
}: {
  /** «octubre» o «esta semana». */
  periodo: string;
  /** Último día del periodo visible: se busca el primer entreno POSTERIOR. */
  ultimoDia: string;
  year: number;
  saltoA: "mes" | "semana";
}) {
  const next = await fetchNextScheduledDate(ultimoDia);

  // Un fallo de consulta no es «tu coach aún no ha programado nada».
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido comprobar tus próximos entrenos" />;
  }

  const titulo = saltoA === "mes" ? `Sin entrenos en ${periodo}` : `Sin entrenos ${periodo}`;
  const nextIso = next.iso;
  const continua = (iso: string) => {
    const [ny, nm, nd] = iso.split("-").map(Number);
    return `Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}.`;
  };

  if (saltoA === "semana") {
    return (
      <AvisoDeSemana
        icono={nextIso ? <CalendarCheck2 aria-hidden /> : <CalendarX2 aria-hidden />}
        titulo={titulo}
        texto={nextIso ? continua(nextIso) : "Tu coach aún no ha programado entrenos y no hay actividades."}
        accion={
          <Link href={nextIso ? hrefSemanaDeLaAgenda(nextIso) : "/coach"} className={`pulsable ${styles.secondary}`}>
            {nextIso ? `Ir a la semana del ${fechaCorta(nextIso)}` : "Habla con tu entrenador"}
          </Link>
        }
      />
    );
  }
  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title={titulo}
        description={`Tu coach aún no ha programado entrenos para ${periodo} y no hay actividades.`}
        action={
          <Link href="/coach" className={`pulsable ${styles.secondary}`}>
            Habla con tu entrenador
          </Link>
        }
      />
    );
  }
  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title={titulo}
      description={continua(nextIso)}
      action={
        <Link href={hrefDia(nextIso)} className={`pulsable ${styles.secondary}`}>
          {`Ir al ${fechaCorta(nextIso)}`}
        </Link>
      }
    />
  );
}
