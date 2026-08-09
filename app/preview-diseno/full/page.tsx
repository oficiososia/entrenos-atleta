/**
 * TEMPORAL — banco de pruebas de la app completa (`diseno/AtletaAppFull.dc.html`,
 * rama `agenda`). Sin auth: se alimenta de las fixtures, no de la base de datos.
 *
 * Lo que se está probando aquí NO es el CSS: es que la pantalla se pueda
 * dibujar con lo que la app YA calcula. Todo lo que se pinta sale de
 * `buildHoyView()`, que solo llama a funciones existentes de `lib/athlete/*`.
 * Al promover, lo único que cambia es de dónde vienen los tres argumentos:
 *
 *   assignments  ← fetchMyAssignments(...)              (lib/athlete/queries)
 *   micro        ← fetchCurrentMicrocycleTarget(...)    (lib/athlete/microcycle)
 *   athleteName  ← requireAthlete()                      (lib/auth)
 *
 * Tema: `?theme=light|dark` fuerza el esquema en el marco (sin nada, manda el
 * sistema). Es el mismo mecanismo que llevará el conmutador de Ajustes, solo
 * que allí el atributo irá en `<html data-theme>`.
 */
import Link from "next/link";

import { TODAY } from "../fixtures";
import { MICROCICLO, SEMANA_FULL, SEMANA_PREV, ATLETA_NOMBRE } from "./fixtures-full";
import { buildHoyView } from "./view-model";
import { FullApp } from "./full-app";

const THEMES = [
  { id: "", label: "Sistema" },
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
] as const;

export default async function PreviewFull({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const { theme } = await searchParams;
  const scheme = theme === "light" || theme === "dark" ? theme : undefined;

  const view = buildHoyView({
    assignments: SEMANA_FULL,
    previousWeek: SEMANA_PREV,
    micro: MICROCICLO,
    athleteName: ATLETA_NOMBRE,
    todayIso: TODAY,
  });

  return (
    <div
      style={{
        colorScheme: scheme,
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: "var(--color-bg)",
      }}
    >
      {/* Conmutador del banco de pruebas. No forma parte del diseño. */}
      <div
        data-preview-chrome
        style={{
          display: "flex",
          gap: 6,
          padding: "6px 10px",
          flexShrink: 0,
          background: "var(--color-surface-2)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        {THEMES.map((t) => {
          const on = (scheme ?? "") === t.id;
          return (
            <Link
              key={t.label}
              href={t.id ? `/preview-diseno/full?theme=${t.id}` : "/preview-diseno/full"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 32,
                padding: "0 12px",
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 600,
                textDecoration: "none",
                background: on ? "var(--color-brand-solid)" : "transparent",
                color: on ? "var(--color-brand-fg)" : "var(--color-fg-muted)",
                border: on ? "none" : "1px solid var(--color-border)",
              }}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {/* El marco. `--safe-top/-bottom` simulan la barra de estado y el
          indicador de inicio del iPhone, que en el navegador valen 0. */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          ["--safe-top" as string]: "48px",
          ["--safe-bottom" as string]: "22px",
        }}
      >
        <FullApp view={view} />
      </div>
    </div>
  );
}
