import { CircleAlert } from "lucide-react";

import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import {
  BarraDeAccion,
  CifrasDeCabecera,
  CuerpoDeFicha,
  LienzoDeFicha,
  SeccionDeFicha,
  TarjetaDeFicha,
} from "@/components/detalle/piezas";
import {
  EjerciciosDeFuerza,
  FilaDelUmbral,
  HojaDePiscina,
  hojaConZonas,
  MaterialDeLaSesion,
  TextoDelEntrenador,
} from "@/components/detalle-sesion/disciplinas";
import { PerfilConPasos } from "@/components/detalle-sesion/perfil-con-pasos";
import { SportIcon } from "@/components/icons/sport";
import { nombreCompartido } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import type { OrigenDeLaFicha } from "@/lib/actividades/ficha";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import { disciplineColor } from "@/lib/design/tokens";
import { cifrasDeLaFicha, claseDeFicha } from "@/lib/detalle-sesion/ficha";
import { hojaPorBloques } from "@/lib/detalle-sesion/hoja";
import { pasosDeLaFicha, vaPorZonas, type RangosDeZona } from "@/lib/detalle-sesion/pasos";
import { materialDeSesion } from "@/lib/workouts/material-de-sesion";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

import { Chip, ID_DEL_TITULO } from "./ficha";
import s from "./ficha.module.css";
import { MarcarComoHecha } from "./marcar-hecha";
import { MenuDeLaFicha, type OpcionDelMenu } from "./menu";

/**
 * LA SESIÓN QUE NO SE HIZO (estado «fallo» de la maqueta): pasó su día y no
 * hay actividad. Lo dice llano, enseña lo que tocaba y deja marcarla como
 * hecha; los «…» llevan a subir el archivo del reloj, al día y al entrenador.
 *
 * «Lo que tocaba» NO se dibuja aquí: son las piezas de la ficha de la sesión
 * planificada (`components/detalle-sesion/`), con sus mismas reglas
 * (`lib/detalle-sesion/`): las cifras de cabecera y su duración
 * (`cifrasDeLaFicha`), el perfil con la lista de pasos, la hoja de la piscina
 * por bloques con su material, los ejercicios de fuerza o el texto del
 * entrenador. Lo único propio es el título de la sección, que es el de la
 * maqueta, y que aquí no se ofrece nada del reloj (el día ya pasó).
 */
const LO_QUE_TOCABA = "Lo que tocaba";

function LoQueTocaba({ a, rangos }: { a: AthleteAssignment; rangos: RangosDeZona }) {
  const clase = claseDeFicha(a);
  // Sin umbral en ese deporte los pasos solo dicen su zona: la última fila
  // lleva a ponerlo, como en la ficha de la sesión.
  const sinUmbral = !rangos || Object.keys(rangos).length === 0;

  if (clase === "fuerza") {
    return (
      <SeccionDeFicha titulo={LO_QUE_TOCABA} detalle="Toca uno para verlo">
        <EjerciciosDeFuerza items={a.strength} />
      </SeccionDeFicha>
    );
  }

  if (clase === "natacion") {
    const material = a.bloques?.material ?? materialDeSesion(a.structure?.steps ?? []);
    const entreno = (a.structure ? hojaPorBloques(a.structure, "natacion") : null) ?? a.bloques;
    const conZonas = entreno ? hojaConZonas(entreno) : vaPorZonas(a.structure?.steps);
    const umbral = sinUmbral && conZonas ? <FilaDelUmbral deporte="natacion" /> : null;
    return (
      <>
        {material.length > 0 ? (
          <SeccionDeFicha titulo="Material">
            <MaterialDeLaSesion material={material} />
          </SeccionDeFicha>
        ) : null}
        <SeccionDeFicha titulo={LO_QUE_TOCABA}>
          {entreno ? (
            <HojaDePiscina entreno={entreno} rangos={rangos} pie={umbral} />
          ) : (
            <TarjetaDeFicha>
              <PerfilConPasos pasos={pasosDeLaFicha(a.structure, { rangos, enMetros: true })} conPerfil={false} />
              {umbral}
            </TarjetaDeFicha>
          )}
        </SeccionDeFicha>
      </>
    );
  }

  if (clase === "bici" || clase === "carrera") {
    const pasos = pasosDeLaFicha(a.structure, { rangos });
    return (
      <SeccionDeFicha titulo={LO_QUE_TOCABA} detalle={pasos.cuantos > 1 ? `${pasos.cuantos} pasos` : undefined}>
        <TarjetaDeFicha>
          <PerfilConPasos pasos={pasos} etiqueta={`Perfil de «${a.title}»`} />
          {sinUmbral && vaPorZonas(a.structure?.steps) ? <FilaDelUmbral deporte={clase === "bici" ? "ciclismo" : "carrera"} /> : null}
        </TarjetaDeFicha>
      </SeccionDeFicha>
    );
  }

  const texto = a.description.trim() !== a.title.trim() ? a.description.trim() : "";
  return (
    <SeccionDeFicha titulo={LO_QUE_TOCABA}>
      <TextoDelEntrenador texto={texto} />
    </SeccionDeFicha>
  );
}

export function FichaDeSesionSinHacer({
  sesion: a,
  fecha,
  rangos,
  volver,
  opciones,
  alMarcar,
}: {
  /** La asignación tal cual llega (`fetchMyAssignments`), como en la ficha de la sesión. */
  sesion: AthleteAssignment;
  /** «Sábado 19 de diciembre» */
  fecha: string;
  /** Cada zona de SU deporte en su ritmo o sus vatios; sin ellos los pasos dicen solo la zona. */
  rangos?: RangosDeZona;
  volver: OrigenDeLaFicha;
  opciones: OpcionDelMenu[];
  /** Adónde ir al marcarla como hecha (el día). */
  alMarcar: string;
}) {
  const deFuerza = a.strength.length > 0;
  const tinte = deFuerza ? undefined : disciplineColor(a.discipline_code);
  return (
    <LienzoDeFicha className={s.ficha}>
      <CabeceraDeFicha
        volver={{ href: volver.href, texto: volver.etiqueta }}
        titulo={tituloConTipo(a.title, a.tipo)}
        idDelTitulo={ID_DEL_TITULO}
        // La otra punta es la fila del Calendario o la tarjeta de «Hoy» que se pulsó.
        compartido={nombreCompartido.sesion(a.id)}
        tinte={tinte}
        tinteDelTexto={tinte}
        icono={deFuerza ? <Icon name="fuerza" /> : <SportIcon discipline={a.discipline_code} />}
        linea={
          <>
            <span>{fecha}</span>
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
        <CifrasDeCabecera cifras={cifrasDeLaFicha(a)} />
        <div data-seccion="plan">
          <LoQueTocaba a={a} rangos={rangos} />
        </div>
      </CuerpoDeFicha>
      <BarraDeAccion etiqueta="Acción principal">
        <MarcarComoHecha id={a.id} alTerminar={alMarcar} />
      </BarraDeAccion>
    </LienzoDeFicha>
  );
}
