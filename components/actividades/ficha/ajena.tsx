import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import { CifrasDeCabecera, CuerpoDeFicha, LienzoDeFicha } from "@/components/detalle/piezas";
import { SportIcon } from "@/components/icons/sport";
import type { CifraDeFicha, OrigenDeLaFicha } from "@/lib/actividades/ficha";
import { disciplineColor, type DisciplineCode } from "@/lib/design/tokens";

import { ID_DEL_TITULO } from "./ficha";
import s from "./ficha.module.css";

/**
 * LA ACTIVIDAD DE OTRA PERSONA: solo lo que Grupo ya comparte
 * (`lib/grupo-social/privacidad.ts`): el deporte, el día, la distancia y el
 * tiempo. Ni la hora exacta, ni el nombre que le puso (puede decir por dónde
 * fue), ni pulso, potencia, ritmo, mapa o notas. La página no llega a leer su
 * detalle. Sin elemento compartido: no hay tarjeta propia de la que venir.
 */
export function FichaAjena({
  titulo,
  disciplina,
  dia,
  cifras,
  volver,
}: {
  titulo: string;
  disciplina: DisciplineCode | null;
  dia: string;
  cifras: CifraDeFicha[];
  volver: OrigenDeLaFicha;
}) {
  const tinte = disciplina ? disciplineColor(disciplina) : undefined;
  return (
    <LienzoDeFicha className={s.ficha}>
      <CabeceraDeFicha
        volver={{ href: volver.href, texto: volver.etiqueta }}
        titulo={titulo}
        idDelTitulo={ID_DEL_TITULO}
        tinte={tinte}
        tinteDelTexto={tinte}
        icono={<SportIcon discipline={disciplina} />}
        linea={<span>{dia}</span>}
      />
      <CuerpoDeFicha>
        <CifrasDeCabecera cifras={cifras} />
        <p className={s.ajena} role="note" data-ficha-ajena>
          Es de otra persona. De sus entrenos solo se comparten la distancia y el tiempo.
        </p>
      </CuerpoDeFicha>
    </LienzoDeFicha>
  );
}
