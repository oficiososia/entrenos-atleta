import type { KitDeMarca } from "../tipos";

/**
 * NEXO, la marca de casa (`docs/marca/HANDOFF.md`, 28-oct-2026, y Amanecer,
 * `docs/marca/AMANECER.md`). Es la marca por defecto: sin `NEXT_PUBLIC_MARCA`,
 * esta. Sus valores son también los que `app/globals.css` trae de serie, así
 * que cambiar uno aquí sin cambiarlo allí no hace nada en Nexo: el test
 * `marcas/marcas.test.ts` lo vigila.
 */
export const nexo: KitDeMarca = {
  id: "nexo",
  nombre: "Nexo",
  colores: {
    tinta: "#121a26", // Noche
    tintaHover: "#2a3442",
    papel: "#f7f5f0", // Papel
    papelTexto: "#f2efe8",
    papelHover: "#d9d5cc",
    fondoOscuro: "#0b1018",
    superficieOscura: "#1a2332",
    acento: { claro: "#b08a4a", oscuro: "#c9a468" }, // latón
    acentoVivo: { claro: "#d9ad66", oscuro: "#e6c58a" },
    acentoTexto: "#7d5f2c", // 5,4:1 sobre Papel
    secundario: { claro: "#2a4a7a", oscuro: "#4f74b8" },
    secundarioTextoOscuro: "#9fb8e6",
    cielo: {
      claro: ["#c99a55", "#dfb57a", "#efd5ab"],
      oscuro: ["#16233a", "#24365a", "#6b5a48"],
    },
    // Cálidos de papel.
    neutros: {
      superficie2: "#efece5",
      borde: "#e2ded5",
      bordeSutil: { claro: "#ece9e2", oscuro: "#1e2836" },
      filaHoy: { claro: "#fbfaf7", oscuro: "#172030" },
      textoSuave: { claro: "#3a4250", oscuro: "#c3c8d0" },
      textoTenue: { claro: "#5b6270", oscuro: "#8e96a3" },
      vidrioSolido: "#fffdf9",
      barraDatos: { claro: "#8a847c", oscuro: "#52525b" },
    },
  },
  // Los de siempre, en la raíz de `public/`: con nombre de la marca porque se
  // sirven `immutable` un año (next.config.ts).
  iconos: {
    png192: "/icon-nexo-192.png",
    png512: "/icon-nexo-512.png",
    maskable512: "/icon-nexo-maskable-512.png",
    apple180: "/icon-nexo-180.png",
    svg: "/icon.svg",
    svgMaskable: "/icon-maskable.svg",
    badge96: "/badge-nexo-96.png",
    favicon: "/favicon.ico",
  },
  arranque: "/splash/nexo-splash-",
  fuente: {
    // Schibsted Grotesk, los dos subconjuntos de `app/layout.tsx`.
    pila: "var(--font-nexo-latin), var(--font-nexo-latin-ext)",
  },
};
