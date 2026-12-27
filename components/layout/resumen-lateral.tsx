import Link from "next/link";

import { fetchMyAssignmentsSinActividades, type AsignacionSinActividades } from "@/lib/athlete/queries";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import { fetchUnreadCount } from "@/lib/athlete/messages";
import { leerNombreDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { carreraDelHero, diasHasta } from "@/lib/athlete/carrera-objetivo";
import { todayIso } from "@/lib/athlete/agenda";
import { lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";

import styles from "./desktop-sidebar.module.css";

/**
 * Lo que la barra lateral de escritorio enseña además de la navegación
 * (estilo iPhone, 20-dic-2026; canvas «Barra lateral del atleta»): la sesión
 * de hoy en pequeño, la próxima carrera con su cuenta atrás, el nombre del
 * entrenador al pie y los mensajes sin leer del chat.
 *
 * Son Server Components que el layout pasa a la barra (Client Component) como
 * huecos, cada uno en su `<Suspense>`: la navegación no espera a ninguno.
 * Solo LEEN, con las mismas consultas que ya usan Hoy y el chat; de la sesión,
 * lo planificado y su estado, SIN las actividades: no pinta nada de ellas, y la
 * barra se calcula en cada carga completa, también en el móvil, que no la enseña.
 */

const DISCIPLINA: Record<string, string> = {
  natacion: "Natación",
  ciclismo: "Bici",
  carrera: "Carrera",
};

const ESTADO: Record<string, string> = {
  planned: "Pendiente",
  completed: "Hecho",
  skipped: "No hecho",
};

/** La sesión de hoy (la primera, si hay varias) y la próxima carrera. */
export async function ResumenLateral({ athleteId }: { athleteId: string }) {
  const hoy = todayIso();
  const supabase = await createClient();
  const [sesiones, eventos] = await Promise.all([
    // Las dos semanas que lee «Hoy», y de ellas el día: en su carga completa es
    // LA MISMA lectura (`leerFilasDeAsignaciones`), no otra más.
    fetchMyAssignmentsSinActividades({ from: sumarDias(lunesDe(hoy), -7), to: sumarDias(lunesDe(hoy), 6) }).then((v) =>
      v.filter((a) => a.scheduled_date === hoy),
    ),
    fetchMyGoalEvents(supabase, athleteId),
  ]);
  const hero = eventos ? carreraDelHero(eventos, hoy) : null;
  return <ResumenLateralVista hoy={hoy} sesion={sesiones[0] ?? null} hero={hero} />;
}

/** La vista del resumen, sin lecturas (la usan `ResumenLateral` y las pruebas). */
export function ResumenLateralVista({
  hoy,
  sesion,
  hero,
}: {
  hoy: string;
  sesion: AsignacionSinActividades | null;
  hero: ReturnType<typeof carreraDelHero>;
}) {
  const dias = hero ? diasHasta(hero.carrera.event_date, hoy) : null;
  const notacion = sesion?.description?.split("\n").find((l) => l.trim())?.trim() ?? "";
  const icono = sesion?.discipline_code ?? (sesion?.strength.length ? "fuerza" : null);

  return (
    <div className={styles.resumen}>
      {sesion ? (
        <Link href={`/?day=${hoy}`} className={styles.tarjeta} data-sesion>
          <span className={styles.tarjetaCabeza}>
            {icono ? (
              <span className={styles.tarjetaIcono} aria-hidden>
                <Icon name={icono} size={14} />
              </span>
            ) : null}
            Hoy{sesion.discipline_code ? ` · ${DISCIPLINA[sesion.discipline_code]}` : ""}
            <span className={styles.tarjetaEstado}>{ESTADO[sesion.status] ?? ""}</span>
          </span>
          <span className={styles.tarjetaTitulo}>{sesion.title}</span>
          {notacion ? <span className={styles.tarjetaNotacion}>{notacion}</span> : null}
        </Link>
      ) : null}
      {hero && dias !== null && dias >= 0 ? (
        <Link href="/objetivos" className={styles.tarjeta} data-fila>
          <span className={styles.cuentaAtras}>
            <span className={styles.cuentaAtrasCifra}>{dias}</span>
            <span>{dias === 1 ? "día" : "días"}</span>
          </span>
          <span className={styles.carrera}>
            <span className={styles.carreraRotulo}>{hero.objetivo ? "Carrera objetivo" : "Próxima carrera"}</span>
            {/* Dos líneas como mucho (con «…»); el nombre entero, al pasar el ratón. */}
            <span className={`${styles.tarjetaTitulo} ${styles.carreraNombre}`} title={hero.carrera.name}>
              {hero.carrera.name}
            </span>
            <span className={styles.carreraFecha}>
              {new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" }).format(
                new Date(`${hero.carrera.event_date}T00:00:00Z`),
              )}{" "}
              · prioridad {hero.carrera.priority}
            </span>
          </span>
        </Link>
      ) : null}
    </div>
  );
}

/** «Entrenador: …» bajo el nombre del atleta. Nada si no se sabe. */
export async function EntrenadorLateral({ coachId }: { coachId: string | null }) {
  const nombre = await leerNombreDelEntrenador(coachId);
  return nombre ? <span className={styles.pieSub}>Entrenador: {nombre}</span> : null;
}

/** La cuenta de mensajes del entrenador sin leer, en la entrada «Chat». */
export async function SinLeerLateral({ athleteId }: { athleteId: string }) {
  const n = await fetchUnreadCount(athleteId);
  if (n <= 0) return null;
  return (
    <span className={styles.insignia} aria-label={`${n} sin leer`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}
