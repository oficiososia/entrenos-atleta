import { decodePolyline, projectToSvg } from "@/lib/strava/polyline";

/**
 * Mapa minimalista de la ruta como SVG: solo la traza (sin tiles).
 * Suficiente para identificar la actividad de un vistazo.
 */
export function ActivityMap({
  polyline,
  className,
}: {
  polyline: string | null | undefined;
  className?: string;
}) {
  if (!polyline) return null;
  const points = decodePolyline(polyline);
  if (points.length < 2) return null;

  const width = 640;
  const height = 240;
  const d = projectToSvg(points, width, height, 12);

  return (
    <section
      className={
        "overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-gradient-to-br from-emerald-500/10 to-sky-500/10 shadow-sm " +
        (className ?? "")
      }
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[240px] w-full"
        role="img"
        aria-label="Ruta de la actividad"
      >
        {/* Sombra suave */}
        <path
          d={d}
          fill="none"
          stroke="#0F172A"
          strokeOpacity={0.1}
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Trazo principal */}
        <path
          d={d}
          fill="none"
          stroke="#FC4C02"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Inicio + fin */}
        <Marker d={d} which="start" />
        <Marker d={d} which="end" />
      </svg>
    </section>
  );
}

function Marker({ d, which }: { d: string; which: "start" | "end" }) {
  // Extrae primer/último punto del path "Mx,y Lx,y L..."
  const tokens = d.split(/[ML]/).filter(Boolean);
  const pick = which === "start" ? tokens[0] : tokens[tokens.length - 1];
  if (!pick) return null;
  const [xs, ys] = pick.trim().split(",");
  const x = Number(xs);
  const y = Number(ys);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const fill = which === "start" ? "#10B981" : "#0F172A";
  return <circle cx={x} cy={y} r={5} fill={fill} stroke="white" strokeWidth={2} />;
}
