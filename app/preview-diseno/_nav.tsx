/** TEMPORAL — barra para saltar entre direcciones. Se borra tras elegir. */
import Link from "next/link";

const DIRS = [
  { id: "actual", label: "Actual" },
  { id: "a", label: "A · Hoy" },
  { id: "b", label: "B · Panel" },
  { id: "c", label: "C · Dorsal" },
  { id: "full", label: "App completa" },
] as const;

export function DirNav({ current }: { current: string }) {
  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        display: "flex",
        gap: 6,
        padding: "8px 12px",
        background: "var(--color-surface-2)",
        borderBottom: "1px solid var(--color-border)",
        overflowX: "auto",
      }}
    >
      {DIRS.map((d) => (
        <Link
          key={d.id}
          href={`/preview-diseno/${d.id}`}
          style={{
            flexShrink: 0,
            display: "inline-flex",
            alignItems: "center",
            minHeight: 34,
            padding: "0 12px",
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: "none",
            background:
              current === d.id ? "var(--color-brand-solid)" : "transparent",
            color:
              current === d.id
                ? "var(--color-brand-fg)"
                : "var(--color-fg-muted)",
            border:
              current === d.id ? "none" : "1px solid var(--color-border)",
          }}
        >
          {d.label}
        </Link>
      ))}
    </div>
  );
}
