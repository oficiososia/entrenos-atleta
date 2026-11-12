"use client";

import { createContext, useActionState, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";

import { saveAssignmentFeedback, type AssignmentActionResult } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { EscalaDeDiez } from "@/components/ui/escala-de-diez";
import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";

import styles from "./lesiones.module.css";

/**
 * LA PREGUNTA CORTA DE DOLOR al marcar una sesión hecha (decisión del dueño
 * del 12-nov-2026, entrenos-online/docs/specs/lesiones/REVISION.md §3.2):
 * mientras tenga una lesión abierta, tras «Marcar hecho» con éxito sale una
 * hoja con la ZONA (a qué lesión va; con una sola, fija) y el DOLOR 0-10.
 *
 * Nada nuevo en la base: «Guardar» manda el mismo `FormData` que la hoja
 * «Cómo te ha ido» (`id`, `dolor`, `dolor_lesion`) a `saveAssignmentFeedback`,
 * que lo escribe en `injury_reports` (tipo `sesion`). «Ahora no» cierra.
 *
 * `PreguntaDeDolor` envuelve la pantalla (Hoy, `hoy-screen.tsx`; el día del
 * calendario, `app/(app)/calendario/dia/[date]/page.tsx`) y
 * `useEstadoDeLaSesion` (`components/agenda/estado-de-la-sesion.tsx`) la
 * llama con `usePreguntaDeDolor()`. Fuera del proveedor, o sin lesión, no hace
 * nada. No se pregunta si esa sesión ya tiene su dolor apuntado.
 */

type Preguntar = (sesion: { id: string; titulo?: string | null }) => void;

const Contexto = createContext<Preguntar | null>(null);

/** Lo que llama «Marcar hecho» al acertar. `null` = aquí no se pregunta. */
export function usePreguntaDeDolor(): Preguntar | null {
  return useContext(Contexto);
}

async function enviar(_prev: AssignmentActionResult | null, formData: FormData): Promise<AssignmentActionResult> {
  try {
    return await saveAssignmentFeedback(formData);
  } catch (e) {
    console.error("[PreguntaDeDolor]", e);
    return { ok: false, error: "No se ha podido guardar. Comprueba tu conexión e inténtalo otra vez." };
  }
}

export function PreguntaDeDolor({
  lesiones,
  yaApuntado,
  children,
}: {
  /** Sus lesiones abiertas que piden el dolor; vacío = no se pregunta. */
  lesiones: readonly LesionParaElDolor[];
  /** El dolor ya apuntado por sesión (`dolorPorSesion`). */
  yaApuntado?: Readonly<Record<string, number>> | null;
  children: ReactNode;
}) {
  const [sesion, setSesion] = useState<{ id: string; titulo: string | null } | null>(null);
  const activo = lesiones.length > 0;
  const preguntar = useMemo<Preguntar | null>(
    () =>
      activo
        ? (s) => {
            if (yaApuntado && yaApuntado[s.id] != null) return;
            setSesion({ id: s.id, titulo: s.titulo ?? null });
          }
        : null,
    [activo, yaApuntado],
  );

  return (
    <Contexto.Provider value={preguntar}>
      {children}
      <Sheet open={sesion != null} onClose={() => setSesion(null)} label="¿Te ha dolido?">
        {sesion ? <Formulario key={sesion.id} sesion={sesion} lesiones={lesiones} onFin={() => setSesion(null)} /> : null}
      </Sheet>
    </Contexto.Provider>
  );
}

function Formulario({
  sesion,
  lesiones,
  onFin,
}: {
  sesion: { id: string; titulo: string | null };
  lesiones: readonly LesionParaElDolor[];
  onFin: () => void;
}) {
  const [dolor, setDolor] = useState<number | null>(null);
  const [state, formAction, pending] = useActionState(enviar, null);
  const zonaId = `pd-zona-${sesion.id}`;
  const dolorId = `pd-dolor-${sesion.id}`;

  const avisado = useRef(false);
  useEffect(() => {
    if (!state?.ok || avisado.current) return;
    avisado.current = true;
    toast.success("Dolor apuntado");
    onFin();
  }, [state, onFin]);

  return (
    <form action={formAction}>
      <SheetTitulo>¿Te ha dolido?</SheetTitulo>
      {sesion.titulo && <SheetDescripcion>{sesion.titulo}</SheetDescripcion>}
      <input type="hidden" name="id" value={sesion.id} />

      <div className={styles.dolorLesiones} role="radiogroup" aria-labelledby={zonaId}>
        <span className={styles.dolorLabel} id={zonaId}>
          Zona
        </span>
        {lesiones.map((l, i) => (
          <label key={l.id} className={styles.dolorCell}>
            <input type="radio" name="dolor_lesion" value={l.id} defaultChecked={i === 0} className={styles.dolorInput} />
            <span className={`pulsable ${styles.dolorLesion}`}>{l.zona ?? l.etiqueta}</span>
          </label>
        ))}
      </div>

      <span className={styles.dolorLabel} id={dolorId}>
        Dolor
      </span>
      <EscalaDeDiez
        name="dolor"
        etiquetaId={dolorId}
        nombreDe={(i) => `Dolor ${i}`}
        valor={dolor}
        onCambio={setDolor}
        className={styles.dolorGrid}
      />
      <span className={styles.dolorPista}>0 es nada; 10, el peor dolor</span>

      {state && !state.ok && (
        <p className={styles.error} role="alert">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}

      <SheetAcciones>
        <Button type="submit" variant="oro" size="grande" loading={pending} disabled={dolor == null}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
        <Button type="button" variant="outline" size="grande" onClick={onFin}>
          Ahora no
        </Button>
      </SheetAcciones>
    </form>
  );
}
