/** TEMPORAL — índice del banco de direcciones. Se borra tras elegir. */
import Link from "next/link";

const DIRS = [
  {
    id: "actual",
    name: "Estado actual",
    claim: "Lo que hay hoy, con los arreglos objetivos ya aplicados.",
  },
  {
    id: "a",
    name: "A · Hoy",
    claim:
      "Enfoque total. Una pantalla = un entreno. Acción fija abajo, siempre al alcance del pulgar.",
  },
  {
    id: "b",
    name: "B · Panel",
    claim:
      "Densidad disciplinada. Sin tarjetas: filetes, cifras monoespaciadas y color solo en zona y estado.",
  },
  {
    id: "c",
    name: "C · Dorsal",
    claim:
      "Editorial deportivo. El entreno como cartel: campo de disciplina a sangre y perfil protagonista.",
  },
  {
    id: "full",
    name: "App completa · «Hoy»",
    claim:
      "El diseño del entrenador (rama agenda) cableado a lo que la app ya calcula: marco de 5 pestañas, hoja de feedback y los dos temas.",
  },
] as const;

export default function PreviewIndex() {
  return (
    <main
      style={{
        maxWidth: 520,
        margin: "0 auto",
        padding: "32px 20px 64px",
        minHeight: "100svh",
      }}
    >
      <h1
        style={{
          margin: 0,
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: "-0.03em",
        }}
      >
        Tres direcciones para la app del atleta
      </h1>
      <p
        style={{
          marginTop: 10,
          fontSize: 15,
          lineHeight: 1.55,
          color: "var(--color-fg-muted)",
        }}
      >
        Mismos datos en las cuatro pantallas, para que la comparación sea justa.
        Míralas en el móvil (o con el navegador a 390 px de ancho). Elige una y
        la llevo a toda la app; también se pueden mezclar piezas.
      </p>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          marginTop: 28,
        }}
      >
        {DIRS.map((d) => (
          <Link
            key={d.id}
            href={`/preview-diseno/${d.id}`}
            style={{
              display: "block",
              minHeight: 44,
              padding: "16px 18px",
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              background: "var(--color-surface)",
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <span style={{ fontSize: 17, fontWeight: 650 }}>{d.name}</span>
            <span
              style={{
                display: "block",
                marginTop: 4,
                fontSize: 14,
                lineHeight: 1.45,
                color: "var(--color-fg-muted)",
              }}
            >
              {d.claim}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
