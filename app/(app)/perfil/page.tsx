import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Plug,
  Target,
} from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { Page } from "@/components/layout/layouts";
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
  icono: ComponenteIcono;
  titulo: string;
  estado: Estado;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-12 items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-[color:var(--color-surface-2)]"
    >
      {/* Fila de lista agrupada (rediseño premium): icono suelto, sin
          cuadradito. Lo que falta se sigue diciendo en ámbar —icono y
          resumen—, que es la única señal de color de la pantalla. */}
      <span
        className={cn(
          "shrink-0",
          estado.completo
            ? "text-[color:var(--color-fg-subtle)]"
            : "text-[color:var(--color-warning-text)]",
        )}
      >
        <Icono className="size-[18px]" aria-hidden />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">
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
            "text-[length:var(--fs-2)] leading-relaxed",
            estado.completo
              ? "text-[color:var(--color-fg-muted)]"
              : "text-[color:var(--color-warning-text)]",
          )}
        >
          {estado.resumen}
        </span>
      </span>

      <ChevronRight
        className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
    </Link>
  );
}

/** Una fila de la cuenta: como `Tarjeta`, sin estado que vigilar. */
function FilaDeCuenta({
  href,
  icono: Icono,
  titulo,
  detalle,
  tour,
}: {
  href: string;
  icono: ComponenteIcono;
  titulo: string;
  detalle: string;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
}) {
  return (
    <Link
      href={href}
      data-tour={tour}
      className="flex min-h-12 items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-[color:var(--color-surface-2)]"
    >
      <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
        <Icono className="size-[18px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">{titulo}</span>
        <span className="text-[length:var(--fs-2)] leading-relaxed text-[color:var(--color-fg-muted)]">{detalle}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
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
 * Hasta el rediseño premium (25-oct) las tres fichas iban en un `<Deck>`
 * (tres tarjetas sueltas). Ahora son UNA lista agrupada con filetes, igual
 * que `/ajustes`: en móvil ocupa el ancho y en escritorio se queda a 2/3 del
 * lienzo, que es la proporción a la que una fila de una línea se lee entera
 * y el chevron sigue cerca de su etiqueta.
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
      <header className="mb-6">
        <div>
          <h1 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">Mi perfil</h1>
          {/* 60ch (`--layout-measure-desc`) y no el ancho del lienzo, igual que
              en `/objetivos`. La frase más larga que puede salir aquí —«Faltan
              3 cosas por decirle a tu entrenador.»— son 42 caracteres y hoy no
              llega a morder, pero el tope es barato y evita que la próxima
              variante de este texto se lea de borde a borde de un monitor. El
              corte entra en `sm:` —no en `lg:`— porque el escalón que más daño
              hace es el de tablet: a 834px el lienzo son 786px útiles. Por
              debajo de 640 no muerde: a 390px el texto ya solo dispone de
              358px. */}
          <p className="mt-1.5 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
            {huecos === 0
              ? "Tu entrenador lo tiene todo."
              : huecos === 1
                ? "Falta una cosa por decirle a tu entrenador."
                : `Faltan ${huecos} cosas por decirle a tu entrenador.`}
          </p>
        </div>
      </header>

      {/* Las tres fichas, en UNA lista agrupada con filetes (rediseño premium),
          como `/ajustes`. Eran tres tarjetas sueltas en un `<Deck>`; en
          escritorio la lista se queda a 2/3 del lienzo para no estirar una
          fila de una línea a 1136px. */}
      <div
        data-tour="perfil-plan"
        className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)] lg:max-w-[calc((100%-16px)*2/3)]"
      >
        <Tarjeta
          href="/ajustes/disponibilidad"
          icono={iconoNexo("calendario")}
          titulo="Disponibilidad"
          estado={semana}
        />
        <Tarjeta href="/zonas" icono={Activity} titulo="Zonas y umbrales" estado={umbrales} />
        <Tarjeta href="/objetivos" icono={Target} titulo="Objetivos" estado={objetivos} />
      </div>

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
        <p className="mt-3 px-1 text-[length:var(--fs-2)] leading-relaxed text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
          Cada hueco lo rellena el plan por su cuenta con un supuesto — horas de
          principiante, todos los días libres, o el trabajo genérico de cualquier
          distancia. Cuanto más le digas, menos tiene que adivinar.
        </p>
      )}
      {/* LA CUENTA (25-oct). Desde que el perfil es la quinta pestaña del
          móvil —con el avatar, en el hueco de Objetivos— y la barra de arriba
          ya no existe, ésta es la puerta a lo que antes colgaba del avatar:
          Integraciones y Ajustes (avisos, instalar la app, Actividades y
          cerrar sesión). Misma lista agrupada, con su rótulo como «Más
          opciones» en Ajustes. */}
      <section className="mt-8" aria-labelledby="perfil-cuenta">
        <h2
          id="perfil-cuenta"
          className="mb-2 px-1 text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-fg-subtle)]"
        >
          Cuenta
        </h2>
        <div className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)] lg:max-w-[calc((100%-16px)*2/3)]">
          {/* 26-oct: la puerta móvil a «Dónde entrenar», que antes eran dos
              pantallas sin un solo enlace en el teléfono. */}
          <FilaDeCuenta
            href="/donde-entrenar"
            tour="perfil-donde-entrenar"
            icono={MapPin}
            titulo="Dónde entrenar"
            detalle="Rutas, tramos, piscinas y pistas"
          />
          <FilaDeCuenta
            href="/integraciones"
            tour="perfil-integraciones"
            icono={Plug}
            titulo="Integraciones"
            detalle="Tu reloj e intervals.icu"
          />
          <FilaDeCuenta
            href="/ajustes"
            icono={iconoNexo("ajustes")}
            titulo="Ajustes"
            detalle="Avisos, la app y cerrar sesión"
          />
        </div>
      </section>

    </Page>
  );
}
