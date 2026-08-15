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

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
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
 * Strava, intervals.icu— y deja de hacer dos trabajos a la vez.
 */

/** Columnas que el `database.types.ts` de este repo no declara (congelado). */
function leer<T>(athlete: Athlete, campo: string, porDefecto: T): T {
  const valor = (athlete as unknown as Record<string, unknown>)[campo];
  return (valor ?? porDefecto) as T;
}

type Estado = { completo: boolean; resumen: string };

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

function estadoSemana(athlete: Athlete): Estado {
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

export default async function PerfilPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const [fisiologiaRes, eventos] = await Promise.all([
    supabase
      .from("athlete_physiology")
      .select("ftp_watts, threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m")
      .eq("athlete_id", athlete.id)
      .maybeSingle(),
    fetchMyGoalEvents(supabase, athlete.id, { futureOnly: true, todayIso: todayIso() }),
  ]);

  const semana = estadoSemana(athlete);
  const umbrales = estadoUmbrales(
    (fisiologiaRes.data as Record<string, number | null> | null) ?? null,
  );
  const objetivos = estadoObjetivos(eventos);

  const huecos = [semana, umbrales, objetivos].filter((e) => !e.completo).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <UserRound className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Mi perfil</h1>
          <p className="text-sm text-[color:var(--color-fg-subtle)]">
            {huecos === 0
              ? "Tu entrenador lo tiene todo."
              : huecos === 1
                ? "Falta una cosa por decirle a tu entrenador."
                : `Faltan ${huecos} cosas por decirle a tu entrenador.`}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        <Tarjeta
          href="/mi-semana"
          icono={CalendarRange}
          titulo="Mi semana"
          estado={semana}
        />
        <Tarjeta href="/zonas" icono={Activity} titulo="Zonas y umbrales" estado={umbrales} />
        <Tarjeta href="/objetivos" icono={Target} titulo="Mis carreras" estado={objetivos} />
      </div>

      {/* Se dice POR QUÉ importa. Un perfil incompleto no es un formulario a
          medias: es un plan calculado con supuestos. */}
      {huecos > 0 && (
        <p className="mt-6 text-xs leading-relaxed text-[color:var(--color-fg-subtle)]">
          Cada hueco lo rellena el plan por su cuenta con un supuesto — horas de
          principiante, todos los días libres, o el trabajo genérico de cualquier
          distancia. Cuanto más le digas, menos tiene que adivinar.
        </p>
      )}
    </div>
  );
}
