import Link from "next/link";
import {
  Activity,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Target,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { Deck, Page } from "@/components/layout/layouts";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import { mandaElGrupo, leerPertenenciaAGrupo, type PertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { cn } from "@/lib/utils";

export const metadata = { title: "Mi perfil" };

/**
 * «Mi perfil» — la portada de lo que el atleta aporta al plan.
 *
 * No mueve ni una pantalla de sitio: reúne las tres que ya existen —su semana,
 * sus umbrales y sus objetivos— y dice EL ESTADO de cada una.
 *
 * Eso es lo que aporta, y no el orden. Hasta ahora el atleta no tenía ningún
 * sitio donde ver que le faltaba el pulso de umbral o que su carrera no tenía
 * distancia: cada hueco degrada el plan y todos eran invisibles. El aviso de
 * «Hoy» cubre un campo; esto los cubre todos.
 *
 * `/ajustes` se queda con lo que es de la APP —notificaciones, instalación,
 * intervals.icu— y deja de hacer dos trabajos a la vez.
 */

/** Lee una columna de `athletes`; `campo` es una clave real de la fila. */
function leer<T>(athlete: Athlete, campo: keyof Athlete, porDefecto: T): T {
  const valor: unknown = athlete[campo];
  return (valor ?? porDefecto) as T;
}

type Estado = { completo: boolean; resumen: string };

/** Lo que dice una tarjeta cuando su consulta falla. */
const NO_COMPROBADO: Estado = {
  completo: false,
  resumen: "No se ha podido comprobar — recarga la página",
};

function Tarjeta({
  href,
  icono: Icono,
  titulo,
  estado,
}: {
  href: string;
  icono: LucideIcon;
  titulo: string;
  estado: Estado;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-4 transition-colors duration-200",
        "bg-[color:var(--color-surface)] hover:border-[color:var(--color-fg-subtle)]",
        estado.completo
          ? "border-[color:var(--color-border)]"
          : "border-[color:var(--color-warning)]/40",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          estado.completo
            ? "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]"
            : "bg-[color:var(--color-warning)]/12 text-[color:var(--color-warning-text)]",
        )}
      >
        <Icono className="size-4.5" aria-hidden />
      </span>

      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-sm font-medium text-[color:var(--color-fg)]">
          {titulo}
          {estado.completo && (
            <CheckCircle2
              className="size-3.5 shrink-0 text-[color:var(--color-success)]"
              aria-label="completo"
            />
          )}
        </span>
        <span
          className={cn(
            "text-xs leading-relaxed",
            estado.completo
              ? "text-[color:var(--color-fg-muted)]"
              : "text-[color:var(--color-warning-text)]",
          )}
        >
          {estado.resumen}
        </span>
      </span>

      <ChevronRight
        className="ml-auto size-4 shrink-0 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
    </Link>
  );
}

/* ── Los tres estados ────────────────────────────────────────────────────── */

const DIA_CORTO = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

function estadoSemana(athlete: Athlete, pertenencia: PertenenciaAGrupo): Estado {
  // De grupo: sus días y horas los marca el grupo; no es un hueco suyo.
  if (mandaElGrupo(pertenencia)) {
    return { completo: true, resumen: `Días y horas de tu grupo «${pertenencia.grupo}»` };
  }
  const horas = leer<number | null>(athlete, "weekly_hours_target", null);
  const dias = leer<number[]>(athlete, "available_days", []);

  // Sin horas el sembrador asume 7 h de principiante: es el hueco más caro.
  if (typeof horas !== "number" || horas <= 0) {
    return { completo: false, resumen: "Faltan tus horas y tus días" };
  }

  const listaDias =
    dias.length === 0 || dias.length === 7
      ? "todos los días"
      : dias.map((d) => DIA_CORTO[d]).join(", ");

  // Coma decimal: «9.5 h» se lee a inglés en una app que habla español.
  const horasTexto = String(horas).replace(".", ",");
  return { completo: true, resumen: `${horasTexto} h · ${listaDias}` };
}

function estadoUmbrales(f: Record<string, number | null> | null): Estado {
  if (!f) return { completo: false, resumen: "Sin ningún umbral" };

  const puestos: string[] = [];
  const faltan: string[] = [];

  const marcar = (valor: number | null | undefined, texto: string, formato: string) => {
    if (typeof valor === "number" && valor > 0) puestos.push(formato);
    else faltan.push(texto);
  };

  const ritmo = f.threshold_pace_s_per_km;
  marcar(
    ritmo,
    "ritmo de carrera",
    ritmo ? `carrera ${Math.floor(ritmo / 60)}'${String(ritmo % 60).padStart(2, "0")}"` : "",
  );
  marcar(f.ftp_watts, "FTP", `FTP ${f.ftp_watts} W`);
  const css = f.css_swim_s_per_100m;
  marcar(
    css,
    "ritmo de nado",
    css ? `nado ${Math.floor(css / 60)}'${String(css % 60).padStart(2, "0")}"` : "",
  );
  marcar(f.threshold_hr, "pulso de umbral", `umbral ${f.threshold_hr} ppm`);

  if (faltan.length === 0) return { completo: true, resumen: puestos.join(" · ") };

  return {
    completo: false,
    resumen:
      puestos.length > 0
        ? `${puestos.join(" · ")} — falta ${faltan.join(" y ")}`
        : "Sin ningún umbral",
  };
}

function estadoObjetivos(
  eventos: Array<{ distance: string | null; priority: string }>,
): Estado {
  if (eventos.length === 0) {
    return { completo: false, resumen: "Ninguna carrera apuntada" };
  }

  const sinDistancia = eventos.filter((e) => !e.distance).length;
  const cuantas = `${eventos.length} ${eventos.length === 1 ? "carrera" : "carreras"}`;

  // Sin distancia el plan usa la plantilla de zonas genérica, sin avisar.
  if (sinDistancia > 0) {
    return {
      completo: false,
      resumen: `${cuantas} · ${sinDistancia === 1 ? "una sin distancia" : `${sinDistancia} sin distancia`}`,
    };
  }

  return { completo: true, resumen: `${cuantas}, con su distancia` };
}

/* ── Página ──────────────────────────────────────────────────────────────── */

/**
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ ESTA PANTALLA SE COMPONE ASÍ (rediseño por ancho, fase de rutas)
 * ─────────────────────────────────────────────────────────────────────────
 * «Mi perfil» padecía la «enfermedad B» del informe: no se estiraba, se
 * ahogaba. Todo vivía dentro de un `mx-auto w-full max-w-2xl` —672px— así que
 * a 1440px de ventana dejaba 336px de canalón muerto POR LADO, y sus tres
 * fichas se pintaban como tres barras de 672px con el icono pegado al borde
 * izquierdo y el chevron (`ml-auto`) a ~600px del texto que anuncia.
 *
 * La primitiva es `<Deck>`, y la razón es una medida, no un gusto: a 390px
 * —donde esta pantalla está calibrada y se lee perfecta— cada ficha mide
 * 358px. Una columna del `<Deck>` mide 363px a 1440 (tres columnas), 385px a
 * 834 (dos) y 348-476px en toda la banda de portátil. Es decir: la baraja
 * devuelve a la ficha EXACTAMENTE la proporción con la que fue diseñada, en
 * vez de estirarla a 672 ó 1136px. El chevron vuelve a estar a un palmo de su
 * etiqueta sin tocar una sola clase de `<Tarjeta>`.
 *
 * Y son tarjetas IGUALES —mismo icono, mismo título, misma línea de estado—,
 * que es literalmente el caso de uso del `<Deck>` y no el de `<MainAside>`:
 * aquí ninguna de las tres manda sobre las otras dos. Se compone igual que la
 * ruta hermana `/objetivos`, que baraja sus carreras con el mismo criterio.
 *
 * A 390px NO se mueve un píxel: `<Page>` pinta el mismo `px-4 py-6` que había
 * escrito a mano, y el hueco del `<Deck>` en móvil (12px) es exactamente el
 * `gap-3` que tenía la lista.
 */
export default async function PerfilPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador) y su FC:
  // el resumen tiene que decir lo mismo que /zonas.
  const [vigentes, eventos, pertenencia] = await Promise.all([
    getUmbralesVigentes(
      supabase,
      athlete.id,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
    ),
    fetchMyGoalEvents(supabase, athlete.id, { futureOnly: true, todayIso: todayIso() }),
    leerPertenenciaAGrupo(supabase, athlete.id),
  ]);

  // Sin saber su grupo, no se le marca nada como hueco.
  const semana = pertenencia.desconocida ? NO_COMPROBADO : estadoSemana(athlete, pertenencia);
  // Un fallo de lectura no es «sin ningún umbral» ni «ninguna carrera
  // apuntada»: la tarjeta dice que no se ha podido comprobar.
  const umbrales = vigentes
    ? estadoUmbrales({
        ftp_watts: vigentes.ftpWatts,
        threshold_hr: vigentes.thresholdHr,
        threshold_pace_s_per_km: vigentes.thresholdPaceSPerKm,
        css_swim_s_per_100m: vigentes.cssSwimSPer100m,
      })
    : NO_COMPROBADO;
  const objetivos = eventos === null ? NO_COMPROBADO : estadoObjetivos(eventos);

  // Lo no comprobado no cuenta como hueco: no se sabe si falta.
  const huecos = [semana, umbrales, objetivos].filter(
    (e) => !e.completo && e !== NO_COMPROBADO,
  ).length;

  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <UserRound className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Mi perfil</h1>
          {/* 60ch (`--layout-measure-desc`) y no el ancho del lienzo, igual que
              en `/objetivos`. La frase más larga que puede salir aquí —«Faltan
              3 cosas por decirle a tu entrenador.»— son 42 caracteres y hoy no
              llega a morder, pero el tope es barato y evita que la próxima
              variante de este texto se lea de borde a borde de un monitor. El
              corte entra en `sm:` —no en `lg:`— porque el escalón que más daño
              hace es el de tablet: a 834px el lienzo son 786px útiles. Por
              debajo de 640 no muerde: a 390px el texto ya solo dispone de
              358px. */}
          <p className="text-sm text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
            {huecos === 0
              ? "Tu entrenador lo tiene todo."
              : huecos === 1
                ? "Falta una cosa por decirle a tu entrenador."
                : `Faltan ${huecos} cosas por decirle a tu entrenador.`}
          </p>
        </div>
      </header>

      {/* Las tres fichas son iguales entre sí, así que van en baraja. El hueco
          del `<Deck>` en móvil son 12px = el `gap-3` que tenía este div, de
          modo que a 390px la pantalla es la misma imagen de antes. */}
      <Deck>
        <Tarjeta
          href="/ajustes/disponibilidad"
          icono={CalendarRange}
          titulo="Mi semana"
          estado={semana}
        />
        <Tarjeta href="/zonas" icono={Activity} titulo="Zonas y umbrales" estado={umbrales} />
        <Tarjeta href="/objetivos" icono={Target} titulo="Mis carreras" estado={objetivos} />
      </Deck>

      {/* Se dice POR QUÉ importa. Un perfil incompleto no es un formulario a
          medias: es un plan calculado con supuestos.

          ESTA es la línea que el medidor cazó como la peor de toda la app:
          113 caracteres en 600px a 1440px de ventana (tests/reports/anchos-BASE
          .json), o sea que la regla de los 90 ya se incumplía ANTES del
          rediseño, con el `max-w-2xl` puesto. Soltarla al lienzo entero la
          habría llevado a ~200.

          El tope va en el propio `<p>` y no en un `<Prose>`, y la diferencia
          está medida: `<Prose>` acota a 68ch resueltos con la fuente del
          contenedor (16px → ~605px), y este párrafo es de 12px, así que dentro
          de un `<Prose>` seguiría dando ~100 caracteres por línea. `ch` se
          resuelve con la fuente del ELEMENTO, de modo que 60ch aquí son ~372px
          y 60 caracteres. Con `sm:` para no tocar el móvil. */}
      {huecos > 0 && (
        <p className="mt-6 text-xs leading-relaxed text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
          Cada hueco lo rellena el plan por su cuenta con un supuesto — horas de
          principiante, todos los días libres, o el trabajo genérico de cualquier
          distancia. Cuanto más le digas, menos tiene que adivinar.
        </p>
      )}
    </Page>
  );
}
