import type { KitDeMarca } from "../tipos";
import { ZONAS_IPHONE } from "../zonas-iphone";

/** La letra del sistema: SF Pro en Apple, Inter si está, Segoe UI en Windows. */
const LETRA_SISTEMA = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", system-ui, sans-serif';

/**
 * NEXO, la marca de casa (`docs/marca/HANDOFF.md`, 28-oct-2026, y Amanecer,
 * `docs/marca/AMANECER.md`). Es la marca por defecto: sin `NEXT_PUBLIC_MARCA`,
 * esta. Sus valores son también los que `app/globals.css` trae de serie, así
 * que cambiar uno aquí sin cambiarlo allí no hace nada en Nexo: el test
 * `marcas/marcas.test.ts` lo vigila.
 *
 * ESTILO iPHONE (23-dic-2026): la app vuelve a Nexo con la base limpia de un
 * iPhone (la misma estructura que estrenó Tritones el 20-dic): grises de iOS,
 * letra del sistema y color solo donde significa algo. Noche es el botón
 * principal; el latón, el único acento (pestaña activa, enlaces, «hoy»,
 * gráficos). Contrastes medidos (WCAG 2.1 AA) en cada línea.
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
  // La letra del sistema en toda la interfaz (SF Pro en el iPhone). Schibsted
  // Grotesk (`app/layout.tsx`) se queda declarada, sin precargar, para quien
  // la pida: `var(--font-nexo-latin), var(--font-nexo-latin-ext)`.
  fuente: { pila: LETRA_SISTEMA },
  estilo: {
    superficies: {
      fondo: { claro: "#f2f2f7", oscuro: "#000000" },
      tarjeta: { claro: "#ffffff", oscuro: "#1c1c1e" },
      tarjeta2: { claro: "#e5e5ea", oscuro: "#2c2c2e" },
      borde: { claro: "#e3e3e8", oscuro: "#38383a" },
      bordeSutil: { claro: "#ededf2", oscuro: "#2c2c2e" },
      filaHoy: { claro: "#faf7f1", oscuro: "#242426" }, // un pelo de latón
    },
    // Los grises de iOS: #1c1c1e 17:1; #4f4f55 7,7:1 sobre blanco y 6,9:1
    // sobre #f2f2f7; #66666b 5,7:1 sobre blanco. En oscuro, #aeaeb2 7,7:1 y
    // #98989d 4,8:1 sobre #2c2c2e.
    texto: {
      tinta: { claro: "#1c1c1e", oscuro: "#ffffff" },
      suave: { claro: "#4f4f55", oscuro: "#aeaeb2" },
      tenue: { claro: "#66666b", oscuro: "#98989d" },
    },
    acento: {
      // Noche con blanco encima, 17,5:1; en oscuro, el papel con Noche, 15,2:1.
      boton: { claro: "#121a26", oscuro: "#f2efe8" },
      botonHover: { claro: "#2a3442", oscuro: "#d9d5cc" },
      botonTexto: { claro: "#ffffff", oscuro: "#121a26" },
      // El latón como texto: 5,3:1 sobre #f2f2f7, 4,7:1 sobre #e5e5ea; en
      // oscuro, 7,3:1 sobre #1c1c1e.
      texto: { claro: "#7d5f2c", oscuro: "#c9a468" },
      tinte: { claro: "#f6efe2", oscuro: "#2e2618" }, // tinta 14,9:1; latón 5,2:1 y 6,4:1
      relleno: { claro: "#9c7a3e", oscuro: "#c9a468" }, // solo gráfico: 3,6:1 y 6,0:1
      foco: { claro: "#8f6d35", oscuro: "#c9a468" }, // 4,3:1 sobre #f2f2f7
    },
    // «Hoy», carreras y lo que pide atención: el mismo latón, más hondo. Un
    // solo acento, como en iOS.
    meta: {
      relleno: "#7d5f2c", // blanco encima 5,9:1
      tinte: { claro: "#f6efe2", oscuro: "#3a2e1a" },
      tinta: { claro: "#6b4f20", oscuro: "#e6c58a" }, // 6,6:1 y 8,0:1 sobre su tinte
      sobreOscuro: "#e6c58a", // 10,6:1 sobre Noche
    },
    cabecera: {
      // Noche con un brillo de latón arriba a la derecha; blanco encima ≥ 12:1.
      fondo:
        "radial-gradient(90% 120% at 100% 0%, rgb(176 138 74 / 0.22) 0%, rgb(176 138 74 / 0) 60%), linear-gradient(135deg, #2a3646 0%, #1a2332 55%, #121a26 100%)",
      sombra: "0 2px 6px rgb(18 26 38 / 0.12), 0 18px 40px rgb(18 26 38 / 0.22)",
      boton: "rgb(255 255 255 / 0.14)",
    },
    forma: {
      sombraTarjeta: {
        claro: "0 1px 2px rgb(18 26 38 / 0.05), 0 6px 18px rgb(18 26 38 / 0.07)",
        oscuro: "0 0 0 1px rgb(255 255 255 / 0.06)",
      },
      sombraBoton: "0 4px 12px rgb(18 26 38 / 0.22)",
      // Los radios de iOS (23-dic: «quítame redondez, me siento demasiado
      // IA»): tarjeta y lista agrupada a 12, botón y campo a 10, chip a 8,
      // hoja a 14. Píldora solo lo que en iOS lo es: segmentados, insignias,
      // puntos y el indicador de la barra de pestañas.
      radioTarjeta: "12px",
      radioCabecera: "12px",
      radioBoton: "10px",
      radioChip: "8px",
      radioControl: "10px",
      radioHoja: "14px",
      // El botón principal de iOS: relleno plano, letra a 600 y sin halo
      // (el 800 con sombra de latón era de Tritones).
      botonPrincipal: { peso: "600", halo: "none" },
      // El control segmentado de iOS (23-dic: la píldora oscura era «demasiado
      // IA»): pista gris (el relleno terciario de iOS), pulgar blanco con su
      // sombra suave; en oscuro, pista oscura y pulgar más claro (#636366).
      segmentado: {
        pista: { claro: "rgb(118 118 128 / 0.12)", oscuro: "rgb(118 118 128 / 0.24)" },
        pulgar: { claro: "#ffffff", oscuro: "#636366" },
        sombraPulgar: "0 3px 8px rgb(0 0 0 / 0.12), 0 3px 1px rgb(0 0 0 / 0.04)",
        radioPista: "9px",
        radioPulgar: "7px",
      },
    },
    // Todo en la letra del sistema: SF Pro Display en títulos y cifras.
    letra: {
      cuerpo: LETRA_SISTEMA,
      titulos: '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", system-ui, sans-serif',
      cifras: '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", system-ui, sans-serif',
      mono: 'ui-monospace, "SF Mono", "Geist Mono", Menlo, Consolas, monospace',
    },
    lateral: {
      fondo: "radial-gradient(120% 50% at 0% 0%, rgb(176 138 74 / 0.16) 0%, rgb(176 138 74 / 0) 70%), #121a26",
      texto: "#eef0f3", // 15,3:1 sobre Noche
      textoSuave: "#aab3c0", // 8,3:1 sobre Noche; 6,8:1 sobre la tarjeta
      icono: "#c9a468",
      elegida: "#c9a468",
      elegidaTexto: "#121a26", // 7,5:1 sobre el latón
      tarjeta: "#1f2a3a",
    },
    zonas: ZONAS_IPHONE,
    // La forma (CTL, ATL y TSB): azul y naranja rojizo que se separan también
    // con daltonismo (dataviz: ΔE 25,9 en claro y 27,1 en oscuro, protanopía)
    // y pasan de 3:1 sobre la tarjeta; la frescura, verde o ámbar de texto.
    pmc: {
      ctl: { claro: "#2f62c4", oscuro: "#5a8ff0" },
      atl: { claro: "#d9480f", oscuro: "#f2672a" },
      tsbPositiva: { claro: "#147a3a", oscuro: "#4ade80" },
      tsbNegativa: { claro: "#ad5008", oscuro: "#fbbf24" },
      contexto: { claro: "#8e8e93", oscuro: "#8e8e93" },
    },
  },
};
