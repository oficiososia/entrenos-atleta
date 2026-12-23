import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { disciplineColor, type DisciplineCode } from "@/lib/design/tokens";
import {
  destinosParaSesion,
  tituloDeSesion,
  type ClaveDestino,
  type SesionDelDia,
} from "@/lib/instalaciones/desde-entreno";

import { SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";

import { AccesoConHoja, AccesoEnlace } from "./accesos";
import styles from "./hoy.module.css";

/**
 * «Dónde entrenar hoy» — la franja que une la sesión del día con el sitio.
 *
 * Existe como banner y no como pestaña porque el shell tiene cinco y meter una
 * sexta tocaba un diseño ya aprobado; y porque el valor no es «busca sitios»
 * sino «hoy te toca esto, y aquí está el sitio».
 *
 * Con dos destinos —el caso de las series de carrera— PREGUNTA en vez de
 * elegir: pista o calle es una decisión del atleta según el día, y adivinarla
 * por él acierta la mitad de las veces.
 *
 * En día de descanso, y en bici cuando la sesión no se puede dimensionar, no
 * se pinta nada. Callar es mejor que mandar a una pantalla que se disculpa.
 *
 * Desde el 28-oct es un ACCESO de la rejilla de «Hoy» (`accesos.tsx`) y no
 * una franja a todo el ancho: con un destino, lleva directo a él; con dos, abre
 * una hoja con la pregunta y las dos opciones.
 */

const ICONO: Record<ClaveDestino, ComponenteIcono> = {
  piscina: iconoNexo("natacion"),
  gimnasio: iconoNexo("fuerza"),
  pista: iconoNexo("tiempo"),
  tramos: iconoNexo("distancia"),
};

export function BannerDondeEntrenar({ sesion }: { sesion: SesionDelDia | null }) {
  const destinos = destinosParaSesion(sesion);
  const titulo = tituloDeSesion(sesion);
  if (destinos.length === 0 || titulo === null) return null;

  const color = colorDe(sesion?.discipline ?? null);

  if (destinos.length === 1) {
    return (
      <AccesoEnlace
        href={destinos[0].href}
        icono={<MapPin />}
        color={color}
        etiqueta="Dónde entrenar"
        detalle={destinos[0].titulo}
      />
    );
  }

  return (
    <AccesoConHoja
      titulo="Dónde entrenar hoy"
      icono={<MapPin />}
      color={color}
      etiqueta="Dónde entrenar"
      detalle={destinos.map((d) => d.titulo).join(" o ")}
    >
      <section
        className={styles.dondeEntrenarGrupo}
        style={{ ["--disc" as string]: color }}
        aria-labelledby="donde-entrenar-titulo"
      >
        <SheetTitulo id="donde-entrenar-titulo">{titulo}</SheetTitulo>
        <SheetDescripcion>¿Dónde las haces?</SheetDescripcion>

        <div className={styles.dondeEntrenarOpciones}>
          {destinos.map((destino) => (
            <Link key={destino.clave} href={destino.href} className={`pulsable pulsable-tarjeta ${styles.dondeEntrenarOpcion}`}>
              <Icono clave={destino.clave} />
              <span className={styles.dondeEntrenarTexto}>
                <span className={styles.dondeEntrenarTitulo}>{destino.titulo}</span>
                <span className={styles.dondeEntrenarDetalle}>{destino.detalle}</span>
              </span>
              <ChevronRight className={`size-4 ${styles.dondeEntrenarChevron}`} aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    </AccesoConHoja>
  );
}

function Icono({ clave }: { clave: ClaveDestino }) {
  const Glifo = ICONO[clave];
  return (
    <span className={styles.dondeEntrenarIcon}>
      <Glifo className="size-4.5" aria-hidden />
    </span>
  );
}

/**
 * La fuerza no tiene color de disciplina en el sistema (solo hay natación,
 * ciclismo y carrera), así que cae a la marca — igual que en /instalaciones.
 * Inventarle un color aquí crearía una cuarta paleta suelta.
 */
function colorDe(discipline: DisciplineCode | null): string {
  return discipline != null ? disciplineColor(discipline) : "var(--color-brand)";
}
