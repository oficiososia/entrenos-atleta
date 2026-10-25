"use client";

import { useActionState } from "react";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { saveAthletePhysiology, type SaveResult } from "./actions";

function formatSecondsToMmSs(secs: number | null): string {
  if (secs == null || !Number.isFinite(secs)) return "";
  const m = Math.floor(secs / 60);
  const s = Math.round(secs - m * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Lo que el formulario enseña al abrirse. FTP, ritmo y CSS son el umbral
 * VIGENTE —el que le prescribe su entrenador, el de sus zonas—; la FC es la
 * suya, de `athlete_physiology`.
 */
export interface PhysiologyInitial {
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
  threshold_pace_s_per_km: number | null;
  css_swim_s_per_100m: number | null;
}

/** Una propuesta de umbral que el entrenador aún no ha resuelto. */
export interface PropuestaPendiente {
  disciplineId: number;
  paceSeconds: number | null;
  cyclingDecimal: number | null;
  proposedAt: string;
}

const NOMBRE_PROPUESTA: Record<string, string> = {
  natacion: "CSS",
  carrera: "ritmo umbral",
  ciclismo: "FTP",
};

/** "FTP 193 W (2,66 W/kg)" · "ritmo umbral 3:40 /km" · "CSS 1:10 /100m". */
function describirPendiente(
  p: PropuestaPendiente,
  bodyWeightKg: number | null,
): string | null {
  switch (p.disciplineId) {
    case 1:
      return p.paceSeconds != null ? `CSS ${formatSecondsToMmSs(p.paceSeconds)} /100m` : null;
    case 3:
      return p.paceSeconds != null ? `ritmo umbral ${formatSecondsToMmSs(p.paceSeconds)} /km` : null;
    case 2: {
      if (p.cyclingDecimal == null) return null;
      const wkg = p.cyclingDecimal.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return bodyWeightKg != null
        ? `FTP ${Math.round(p.cyclingDecimal * bodyWeightKg)} W (${wkg} W/kg)`
        : `FTP ${wkg} W/kg`;
    }
    default:
      return null;
  }
}

export function PhysiologyForm({
  initial,
  pendientes,
  bodyWeightKg,
}: {
  initial: PhysiologyInitial;
  /** `null` = no se han podido leer. */
  pendientes: PropuestaPendiente[] | null;
  bodyWeightKg: number | null;
}) {
  const [state, formAction] = useActionState<SaveResult | null, FormData>(
    saveAthletePhysiology,
    null,
  );
  const textosPendientes = (pendientes ?? [])
    .map((p) => describirPendiente(p, bodyWeightKg))
    .filter((t): t is string => t != null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {/* ── LOS CINCO CAMPOS, EN DOS COLUMNAS A PARTIR DE 640px ─────────────
          Este formulario no tenía UNA SOLA variante por ancho, y era el sitio
          donde más se notaba: son cinco cifras cortas —«245», «168», «188»,
          «4:15», «1:35»— y cada `<input>` se estiraba a casi 600px dentro del
          `max-w-2xl` de la página. Un riel de medio metro de píxeles para
          escribir tres dígitos, con el cursor perdido en el extremo izquierdo
          y el sufijo («W», «lpm») a un palmo de distancia.

          El reparto en dos columnas los deja en ~274px dentro del `<Prose>`
          que la página pone alrededor (605px de tarjeta menos su relleno), y
          ~365px en tablet. Doscientos setenta y cuatro es el ancho de un campo
          numérico honrado: la cifra, su sufijo pegado y el ojo sin viajar.

          Dos columnas CLAVADAS y no una rejilla auto-regulada con
          `--layout-grid-min`: ese token (220px) está calibrado para piezas de
          UNA LÍNEA, y estos campos son tres —etiqueta, campo y la frase de
          ayuda—, así que a 220px la ayuda se parte en tres renglones y el
          formulario se vuelve una pared de texto. Cinco campos en dos columnas
          dejan la quinta fila a medias, con el hueco a la derecha del CSS de
          natación; ordenarlos para «cuadrar» habría cambiado el orden de
          lectura en móvil, que es el que la línea base fija.

          `grid` con una columna y `gap-4` es exactamente lo que pintaba el
          `flex flex-col gap-4` que había: a 390px no se mueve un píxel. */}
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          name="ftp_watts"
          label="FTP (W) — ciclismo"
          defaultValue={
            initial.ftp_watts != null ? String(initial.ftp_watts) : ""
          }
          placeholder="ej. 245"
          suffix="W"
          hint="Lo fija tu entrenador. Si lo cambias, se lo propones."
        />
        <NumberField
          name="threshold_hr"
          label="FC umbral (lpm)"
          defaultValue={
            initial.threshold_hr != null ? String(initial.threshold_hr) : ""
          }
          placeholder="ej. 168"
          suffix="lpm"
          hint="Frecuencia cardíaca de tu umbral (LT2 / FC máx sostenible ~1h)."
        />
        <NumberField
          name="max_hr"
          label="FC máxima (lpm)"
          defaultValue={initial.max_hr != null ? String(initial.max_hr) : ""}
          placeholder="ej. 188"
          suffix="lpm"
          hint="Pico de pulsaciones que has visto en un test máximo."
        />
        <PaceField
          name="threshold_pace"
          label="Ritmo umbral — carrera"
          defaultValue={formatSecondsToMmSs(initial.threshold_pace_s_per_km)}
          suffix="/ km"
          hint="Lo fija tu entrenador. Si lo cambias, se lo propones."
        />
        <PaceField
          name="css_swim"
          label="CSS — natación"
          defaultValue={formatSecondsToMmSs(initial.css_swim_s_per_100m)}
          suffix="/ 100m"
          hint="Lo fija tu entrenador. Si lo cambias, se lo propones."
        />
      </div>

      {pendientes === null && (
        <p className="text-xs text-[color:var(--color-warning-text)]">
          No hemos podido comprobar si tienes propuestas pendientes con tu
          entrenador.
        </p>
      )}
      {textosPendientes.length > 0 && (
        <p className="text-sm text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
          Pendiente de que tu entrenador lo revise: {textosPendientes.join(" · ")}.
        </p>
      )}

      {state?.ok === true && state.blocked === 0 && (
        <div className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
          <CheckCircle2 className="size-4" aria-hidden />
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            {resumenGuardado(state)}
          </span>
        </div>
      )}
      {state?.ok === true &&
        state.avisos.map((aviso) => (
          <div
            key={aviso}
            className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-warning-text)]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="sm:max-w-[var(--layout-measure-desc)]">{aviso}</span>
          </div>
        ))}
      {/* Guardar los umbrales y recalcular el TSS son dos cosas distintas, y
          antes las dos salían en verde pasara lo que pasara. Si la escritura
          del TSS se queda a cero se dice, con su tono propio: lo primero sí
          funcionó, lo segundo no, y no es culpa de los datos del atleta. */}
      {state?.ok === true && state.blocked > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-warning-text)]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {/* 60ch sobre el texto, no sobre la caja: el aviso son ~155
              caracteres y el `<Prose>` que la página pone alrededor mide 708px
              reales, donde a un `text-sm` le caben ~100 por línea. El `ch`
              solo cuenta caracteres bien si vive donde vive el texto — ver la
              nota larga de `page.tsx`. */}
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            Frecuencia cardiaca guardada, pero el TSS no se pudo escribir en{" "}
            {state.blocked}{" "}
            {state.blocked === 1 ? "actividad" : "actividades"}. Es un problema
            de permisos de la aplicación, no de tus datos — avisa a tu
            entrenador.
          </span>
        </div>
      )}
      {state?.ok === false && (
        <div className="flex items-center gap-2 rounded-md border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-3 py-2 text-sm text-[color:var(--color-danger-text)]">
          <AlertCircle className="size-4" aria-hidden />
          {/* El mensaje viene de la acción de servidor y puede tener el largo
              que quiera, así que se envuelve para poder acotarlo: un texto
              suelto dentro de un flex es un ítem anónimo y no admite clase.
              Envolverlo no mueve nada —un ítem anónimo ya se comporta como
              ítem de flex— y a cambio deja de poder pasarse de 90 caracteres
              cuando la acción devuelva un motivo largo. */}
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            {state.error}
          </span>
        </div>
      )}

      <div className="flex justify-end pt-1">
        <Button type="submit" variant="brand" size="md" formAware>
          <Save className="size-4" aria-hidden />
          Guardar
        </Button>
      </div>
    </form>
  );
}

/** Qué pasó en el guardado, en una frase. */
function resumenGuardado(state: Extract<SaveResult, { ok: true }>): string {
  const partes: string[] = [];
  if (state.propuestas.length > 0) {
    partes.push(
      `Enviado a tu entrenador: ${state.propuestas.map((c) => NOMBRE_PROPUESTA[c] ?? c).join(", ")}. Tus zonas cambiarán cuando lo adopte`,
    );
  }
  if (state.tssRecalculado) {
    partes.push(
      `Frecuencia cardiaca guardada y TSS recalculado: ${state.tssUpdated} actualizadas${
        state.unscored > 0 ? ` · ${state.unscored} sin base de cálculo` : ""
      }`,
    );
  }
  if (partes.length === 0) return "No había nada nuevo que guardar.";
  return `${partes.join(". ")}.`;
}

function NumberField({
  name,
  label,
  defaultValue,
  placeholder,
  suffix,
  hint,
}: {
  name: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    /* `min-w-0`: el `<label>` es el ITEM del grid (`grid sm:grid-cols-2` en
     * el padre). Sin él, el grid usa el ancho «automático mínimo» del label
     * para decidir cuánto puede encoger la columna — y ese mínimo, por
     * defecto, es el min-content del label entero (306px, medido), NO 0. El
     * `<input>` de abajo ya tenía `min-w-0` y el `<span>` que lo envuelve ya
     * llevaba `overflow-hidden` (que igual pone su propio mínimo automático a
     * cero), pero ninguno de los dos alcanza al ABUELO: el label, como es
     * `overflow: visible` (nunca se tocó), seguía imponiendo 306px al grid
     * aunque sus hijos ya supieran encoger. Es este nivel — y no el input —
     * el que de verdad estaba forzando el desborde de +19px en `/zonas` a
     * 320px. */
    <label className="min-w-0 flex flex-col gap-1.5">
      <span className="text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <span className="flex items-stretch overflow-hidden rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] focus-within:border-[color:var(--color-brand)]">
        <input
          type="number"
          inputMode="numeric"
          step="1"
          min="0"
          id={name}
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          /* El `id` es la diana de los enlaces «falta este dato» de la tabla de
           * zonas (`zones-table.tsx` → `#${name}`). Al saltar aquí el navegador
           * además FOCALIZA el campo, así que se puede escribir directamente.
           * `scroll-mt-24` deja hueco para el Topbar pegajoso (h-14) y para la
           * etiqueta del campo — sin él, el salto deja el input pegado al borde
           * superior y no se ve de qué campo se trata.
           *
           * `py-2.5` (antes `py-2`): 10+24+10 = 44px de alto, el suelo táctil
           * del contrato — antes eran 40px (8+24+8). El sufijo de al lado
           * (`items-stretch` en el `<span>` padre) se estira solo a la par, sin
           * tocarlo.
           *
           * `min-w-0` AQUÍ no es el que arregla el desborde de `/zonas` — ese
           * fix vive en el `<label>` de más abajo, y la nota larga está ahí.
           * Este es el complemento defensivo: el `<span>` padre lleva
           * `overflow-hidden`, así que si el propio `<input>` se negara a
           * encoger por debajo de su mínimo de navegador, el resultado no
           * sería desbordar la página sino RECORTAR el número por dentro de su
           * caja — invisible en este muestreo (180-285px de sitio siempre
           * sobró en los cuatro anchos medidos) pero real en cualquier
           * contenedor más estrecho todavía. */
          className="min-w-0 flex-1 scroll-mt-24 bg-transparent px-3 py-2.5 text-base text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)]"
        />
        {suffix && (
          <span className="flex items-center bg-[color:var(--color-surface-2)] px-3 text-sm text-[color:var(--color-fg-muted)]">
            {suffix}
          </span>
        )}
      </span>
      {hint && (
        <span className="text-xs text-[color:var(--color-fg-subtle)]">
          {hint}
        </span>
      )}
    </label>
  );
}

function PaceField({
  name,
  label,
  defaultValue,
  suffix,
  hint,
}: {
  name: string;
  label: string;
  defaultValue: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    // `min-w-0` en el label: ver la nota larga en NumberField — mismo motivo.
    <label className="min-w-0 flex flex-col gap-1.5">
      <span className="text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <span className="flex items-stretch overflow-hidden rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] focus-within:border-[color:var(--color-brand)]">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{1,2}:[0-9]{2}"
          id={name}
          name={name}
          defaultValue={defaultValue}
          placeholder="mm:ss"
          /* Ver la nota de `id` + `scroll-mt-24` en NumberField: mismo motivo.
           * `py-2.5` (suelo táctil de 44px) + `min-w-0` (encogido defensivo,
           * NO el fix del desborde — ese está en el `<label>`): mismo cambio y
           * mismo porqué que en NumberField. Este campo (CSS — natación,
           * sufijo «/ 100m») era el más ancho de los cinco y el que más cerca
           * estaba de reventar el contenedor antes del fix del `<label>`. */
          className="min-w-0 flex-1 scroll-mt-24 bg-transparent px-3 py-2.5 text-base tabular-nums text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)]"
        />
        {suffix && (
          <span className="flex items-center bg-[color:var(--color-surface-2)] px-3 text-sm text-[color:var(--color-fg-muted)]">
            {suffix}
          </span>
        )}
      </span>
      {hint && (
        <span className="text-xs text-[color:var(--color-fg-subtle)]">
          {hint}
        </span>
      )}
    </label>
  );
}
