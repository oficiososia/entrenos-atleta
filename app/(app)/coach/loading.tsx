/**
 * loading.tsx — esqueleto de carga del canal coach↔atleta.
 *
 * Aparece mientras `page.tsx` espera los datos (historial + nombre del coach).
 * Imita la estructura de la pantalla real: cabecera + burbujas + compositor.
 */

export default function CoachLoading() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--color-bg)",
      }}
    >
      {/* Cabecera */}
      <div
        style={{
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: "11px",
          padding: "12px 16px",
          borderBottom: "1px solid var(--color-border-subtle)",
        }}
      >
        <div
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "999px",
            background: "var(--color-surface-2)",
            animation: "pulse 1.5s ease-in-out infinite",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div
            style={{
              width: "120px",
              height: "14px",
              borderRadius: "4px",
              background: "var(--color-surface-2)",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          />
          <div
            style={{
              width: "80px",
              height: "10px",
              borderRadius: "4px",
              background: "var(--color-surface-2)",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          />
        </div>
      </div>

      {/* Burbujas de skeleton */}
      <div style={{ flex: 1, padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
        {[
          { width: "65%", align: "flex-start" },
          { width: "48%", align: "flex-end" },
          { width: "72%", align: "flex-start" },
          { width: "55%", align: "flex-end" },
        ].map(({ width, align }, i) => (
          <div
            // eslint-disable-next-line react/no-array-index-key
            key={i}
            style={{
              width,
              height: "44px",
              borderRadius: "14px",
              background: "var(--color-surface-2)",
              alignSelf: align,
              animation: "pulse 1.5s ease-in-out infinite",
              animationDelay: `${i * 0.12}s`,
            }}
          />
        ))}
      </div>

      {/* Compositor de skeleton */}
      <div
        style={{
          flexShrink: 0,
          padding: "10px 16px 14px",
          borderTop: "1px solid var(--color-border-subtle)",
          display: "flex",
          gap: "9px",
          alignItems: "center",
        }}
      >
        <div
          style={{
            flex: 1,
            height: "44px",
            borderRadius: "999px",
            background: "var(--color-surface-2)",
            animation: "pulse 1.5s ease-in-out infinite",
          }}
        />
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "999px",
            background: "var(--color-surface-2)",
            animation: "pulse 1.5s ease-in-out infinite",
          }}
        />
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
