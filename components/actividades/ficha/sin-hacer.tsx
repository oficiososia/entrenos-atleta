import { CircleAlert } from "lucide-react";

import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import { BarraDeAccion, CifrasDeCabecera, CuerpoDeFicha, LienzoDeFicha } from "@/components/detalle/piezas";
import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { SportIcon } from "@/components/icons/sport";
import type { CifraDeFicha, OrigenDeLaFicha } from "@/lib/actividades/ficha";
import { disciplineColor, type DisciplineCode } from "@/lib/design/tokens";
import type { EntrenoPorBloques } from "@/lib/workouts/entreno-por-bloques";

import { Chip, ID_DEL_TITULO, Seccion } from "./ficha";
import s from "./ficha.module.css";
import { MarcarComoHecha } from "./marcar-hecha";
import { MenuDeLaFicha, type OpcionDelMenu } from "./menu";

/**
 * LA SESIÓN QUE NO SE HIZO (estado «fallo» de la maqueta): pasó su día y no
 * hay actividad. Lo dice llano, enseña lo que tocaba y deja marcarla como
 * hecha; los «…» llevan a subir el archivo del reloj, al día y al entrenador.
 *
 * Props pequeñas a propósito: la pinta la ruta
 * `app/(app)/actividades/sin-hacer/[fecha]/[asignacion]` y puede pintarla
 * cualquier otra pantalla que tenga la sesión leída.
 */
export interface SesionSinHacer {
  id: string;
  titulo: string;
  disciplina: DisciplineCode | null;
  /** «Sábado 19 de diciembre» */
  fecha: string;
  /** Hasta tres: lo que el plan decía (distancia, duración, TSS). */
  cifras: CifraDeFicha[];
  bloques: EntrenoPorBloques | null;
  /** El texto de la sesión, si no se pudo maquetar por bloques. */
  descripcion: string | null;
}

export function FichaDeSesionSinHacer({
  sesion,
  volver,
  opciones,
  alMarcar,
}: {
  sesion: SesionSinHacer;
  volver: OrigenDeLaFicha;
  opciones: OpcionDelMenu[];
  /** Adónde ir al marcarla como hecha (el día). */
  alMarcar: string;
}) {
  const tinte = sesion.disciplina ? disciplineColor(sesion.disciplina) : undefined;
  return (
    <LienzoDeFicha className={s.ficha}>
      <CabeceraDeFicha
        volver={{ href: volver.href, texto: volver.etiqueta }}
        titulo={sesion.titulo}
        idDelTitulo={ID_DEL_TITULO}
        tinte={tinte}
        tinteDelTexto={tinte}
        icono={<SportIcon discipline={sesion.disciplina} />}
        linea={
          <>
            <span>{sesion.fecha}</span>
            <Chip chip={{ texto: "No realizado", estado: "mal" }} />
          </>
        }
        acciones={<MenuDeLaFicha titulo="Esta sesión" opciones={opciones} origen={null} />}
      />
      <CuerpoDeFicha>
        <p className={s.aviso} role="note" data-sesion-sin-hacer>
          <CircleAlert aria-hidden />
          <span>
            <b>No consta que la hicieras.</b> Si la hiciste sin reloj, márcala como hecha; si llevabas reloj, sube el archivo .FIT.
          </span>
        </p>
        <CifrasDeCabecera cifras={sesion.cifras} />
        {sesion.bloques || sesion.descripcion ? (
          <Seccion id="plan" titulo="Lo que tocaba" className={s.loQueTocaba}>
            {sesion.bloques ? <EntrenoPorBloquesVista entreno={sesion.bloques} /> : <p>{sesion.descripcion}</p>}
          </Seccion>
        ) : null}
      </CuerpoDeFicha>
      <BarraDeAccion etiqueta="Acción principal">
        <MarcarComoHecha id={sesion.id} alTerminar={alMarcar} />
      </BarraDeAccion>
    </LienzoDeFicha>
  );
}
