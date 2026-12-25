import type { ComponentType, CSSProperties, Ref, SVGProps } from "react";

/**
 * Iconos de Nexo — el set propio de la marca (docs/marca/HANDOFF.md,
 * «Iconografía»; paths de `docs/marca/iconos.json`).
 *
 * Retícula 24, trazo 1.75 por defecto (2 en la pestaña activa), extremos y
 * uniones redondeados, sin relleno. Tamaños de la casa: 16 (solo chips), 20 y
 * 24. El color es `currentColor`: el icono hereda el del texto que acompaña.
 *
 * Decorativo por defecto (`aria-hidden`). Con `title`, deja de estarlo: pasa a
 * `role="img"` y el título es su nombre accesible.
 *
 * QUIÉN LO USA: la navegación (`components/layout/nav-config.ts`), el icono de
 * disciplina (`components/icons/sport.tsx`) y los sitios donde lucide-react
 * tenía un icono con el MISMO significado. Lo que el set no tiene (mapa,
 * descargar, flechas de mes…) sigue en lucide: aquí no se inventan iconos.
 */

/** Los paths de cada icono, en la retícula de 24. */
const PATHS = {
  hoy: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
  calendario: "M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1ZM4 10h16M8 3v4M16 3v4",
  coach: "M5 4.5h14a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1ZM8 9h8M8 12h5",
  // «grupo» (1-nov-2026): la pestaña de la sección social. Dos figuras, la de
  // delante entera y la de detrás asomando, con la misma geometría que el resto.
  grupo: "M6 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 19.5v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M15 5.2a2.6 2.6 0 1 1 0 5.1M17.5 13.6a4.5 4.5 0 0 1 3.5 4.4v1.5",
  analitica: "M4 20h16M7 16v-4M12 16V6M17 16v-7",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  natacion: "M3 15.5c2 0 2.5-1.5 4.5-1.5S10 15.5 12 15.5s2.5-1.5 4.5-1.5 2.5 1.5 4.5 1.5M3 19.5c2 0 2.5-1.5 4.5-1.5S10 19.5 12 19.5s2.5-1.5 4.5-1.5 2.5 1.5 4.5 1.5M7 11l4-4.5 4 3M16 6.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  ciclismo: "M2.5 16a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M14.5 16a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M6 16l3.5-6.5h6.5L18 16M9.5 9.5L12 16M14 6.5h3",
  // «carrera» (23-dic-2026): las huellas de lucide (`Footprints`, 1.17), como el
  // boceto del detalle. La zapatilla de antes, a 16-20 px, se leía como un barco.
  carrera: "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0ZM20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0ZM16 17h4M4 13h4",
  fuerza: "M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11",
  pulso: "M3 12h4l2-5 3 10 2-5h7",
  potencia: "M13 3L5 13.5h6L10 21l8-10.5h-6Z",
  tiempo: "M6 13.5a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 13.5v-3M10 3h4M12 3v4.5M18 7l1.5-1.5",
  distancia: "M5 19c0-4 3-5.5 7-5.5s7-1.5 7-5.5M3.5 19a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M17.5 6a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  hecho: "M5 12.5l4.5 4.5L19 7.5",
  anadir: "M12 5v14M5 12h14",
  atras: "M15 5l-7 7 7 7",
  cerrar: "M6 6l12 12M18 6L6 18",
  avisos: "M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5a2 2 0 0 0 4 0",
  enviar: "M4 12l16-7-6 16-3-6.5Z M11 14.5l9-9.5",
  nexo: "M6 18V6M18 18V6M6 6l12 12",
} as const;

export type NombreIcono = keyof typeof PATHS;

/** Los 21 nombres, en el orden del handoff (+ «grupo», tras «coach»). */
export const NOMBRES_ICONO = Object.keys(PATHS) as NombreIcono[];

/** El path de un icono (para quien necesite el trazo suelto, p. ej. un test). */
export function pathDeIcono(nombre: NombreIcono): string {
  return PATHS[nombre];
}

/** Trazo por defecto de la marca. */
export const TRAZO_ICONO = 1.75;

/** Trazo del icono de la pestaña (o entrada de la barra lateral) activa. */
export const TRAZO_ICONO_ACTIVO = 2;

export interface IconProps
  extends Omit<SVGProps<SVGSVGElement>, "ref" | "name" | "children"> {
  name: NombreIcono;
  /** 16 (solo chips), 20 o 24. Una clase de tamaño (`size-5`) también manda. */
  size?: number | string;
  strokeWidth?: number | string;
  /** Nombre accesible. Sin él, el icono es decorativo (`aria-hidden`). */
  title?: string;
  ref?: Ref<SVGSVGElement>;
}

export function Icon({
  name,
  size = 20,
  strokeWidth = TRAZO_ICONO,
  title,
  ref,
  ...rest
}: IconProps) {
  const accesible = title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const };
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-icono={name}
      {...accesible}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  );
}

/**
 * Lo que necesita quien recibe un icono COMO COMPONENTE (la navegación, los
 * avisos, las métricas de una tarjeta). Lo cumplen a la vez un icono de Nexo
 * (`iconoNexo`) y uno de lucide, así que una lista puede mezclar los dos
 * mientras queden iconos sin equivalente en el set.
 */
export interface PropsComponenteIcono {
  className?: string;
  size?: number | string;
  strokeWidth?: number | string;
  style?: CSSProperties;
  "aria-hidden"?: boolean | "true" | "false";
}

export type ComponenteIcono = ComponentType<PropsComponenteIcono>;

const COMPONENTES = new Map<NombreIcono, ComponenteIcono>();

/** Un icono de Nexo como componente, para pasarlo donde se espera uno. */
export function iconoNexo(nombre: NombreIcono): ComponenteIcono {
  let c = COMPONENTES.get(nombre);
  if (!c) {
    const Componente = (props: PropsComponenteIcono) => (
      <Icon name={nombre} {...props} />
    );
    Componente.displayName = `Icono(${nombre})`;
    c = Componente;
    COMPONENTES.set(nombre, c);
  }
  return c;
}
