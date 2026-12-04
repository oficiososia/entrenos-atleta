import { MarcoDeEntrada, TarjetaDeEntrada } from "@/components/entrada/marco-de-entrada";
import { TEXTOS_PUBLICOS_SON_BORRADOR, textoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { horaFirmada } from "@/lib/preparacion-carrera/anti-bots";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { fotoDePortada } from "@/lib/preparacion-carrera/foto-de-portada";
import { desdeDondeSeMide } from "@/lib/preparacion-carrera/hotel/candidatos";
import type { CandidatosDelHotel } from "@/lib/preparacion-carrera/hotel/geocodificar";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import type { EntradaDelCatalogo } from "@/lib/preparacion-carrera/modelo";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";

import { FormularioPublico, type EstadoDelFormularioPublico } from "./formulario-publico";
import s from "./pagina-del-formulario.module.css";
import { PortadaPublica } from "./portada-publica";

/**
 * La página de la información COMPLETA de protección de datos de este formulario:
 * la de su entrenador (`app/preparar/[entrenador]/privacidad`) o, en la muestra
 * (sin entrenador), la suya, que con la entrega automática lleva `?auto=1`.
 */
export function rutaDeLaInformacionCompleta(entrenador: string | null, entregaAutomatica: boolean): string {
  if (entrenador) return `/preparar/${encodeURIComponent(entrenador)}/privacidad`;
  return `/formulario-de-muestra/privacidad${entregaAutomatica ? "?auto=1" : ""}`;
}

/**
 * LA PÁGINA DEL FORMULARIO PÚBLICO, entera (portada + formulario): la pintan
 * `/preparar/<entrenador>/<carrera>` (la de verdad) y `/formulario-de-muestra/<carrera>`
 * (`formulario-de-muestra.ts`, solo en local), para que la muestra sea
 * EXACTAMENTE lo que se publica. El nombre del entrenador llega de los datos
 * (la dirección resuelta en la base), nunca de una constante. En el móvil, la
 * portada encima del formulario; desde 1024 px (escritorio y el iPad en las dos
 * posturas), la portada fija a la izquierda y el formulario a la derecha.
 */
export function PaginaDelFormulario({
  entrada: e,
  productos,
  config,
  accion,
  hotel,
  entrenador,
}: {
  entrada: EntradaDelCatalogo;
  productos: readonly ProductoDeNutricion[] | null;
  /** (52) `entregaAutomatica`: su «Generar y entregar al recibir» encendido (la primera capa lo dice). */
  config: { secreto: string; responsable: string; contacto: string; entregaAutomatica?: boolean; conRetraso?: boolean };
  accion: (prev: EstadoDelFormularioPublico, datos: FormData) => Promise<EstadoDelFormularioPublico>;
  /**
   * «Mi hotel» (las dos acciones: «Buscar» y el mapita): la de verdad, con
   * `HOTEL_EN_EL_FORMULARIO_PUBLICO`; la muestra lo enseña siempre. `null`, sin él.
   */
  hotel: { buscar: (f: FormData) => Promise<CandidatosDelHotel>; planos: (f: FormData) => Promise<PlanoParaPintar[]> } | null;
  /** La dirección del entrenador («borja»): las condiciones la llevan para nombrarle. `null` en la muestra. */
  entrenador: string | null;
}) {
  return (
    <MarcoDeEntrada ancho="doble">
      <div className={s.rejilla}>
        <PortadaPublica
          carrera={e.nombre}
          distancia={e.distancia_oficial}
          meta={[fmtFecha(e.fecha), e.ciudad].filter(Boolean).join(" · ")}
          entrenador={config.responsable}
          foto={fotoDePortada(e.clave)}
          className={s.portada}
        />
        <TarjetaDeEntrada className={s.formulario}>
          <FormularioPublico
            accion={accion}
            clave={e.clave}
            abiertoEn={horaFirmada(config.secreto, e.clave)}
            responsable={config.responsable}
            contacto={config.contacto}
            textoCasillaInforme={textoDeCasillaPublica("informe_carrera", config.responsable)}
            textoCasillaComercial={textoDeCasillaPublica("comunicaciones_entrenador", config.responsable)}
            triatlon={e.deporte === "triathlon"}
            borrador={TEXTOS_PUBLICOS_SON_BORRADOR}
            productos={productos}
            conCorreo={enviadorDelEntorno().real}
            hotel={hotel ? { ...hotel, referencia: desdeDondeSeMide(e) } : null}
            condicionesHref={entrenador ? `/preparar/condiciones?de=${encodeURIComponent(entrenador)}` : "/preparar/condiciones"}
            privacidadHref={rutaDeLaInformacionCompleta(entrenador, config.entregaAutomatica === true)}
            entregaAutomatica={config.entregaAutomatica === true}
            conRetraso={config.conRetraso === true}
          />
        </TarjetaDeEntrada>
      </div>
    </MarcoDeEntrada>
  );
}
