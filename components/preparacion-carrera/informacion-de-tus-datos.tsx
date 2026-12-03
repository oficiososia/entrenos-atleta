import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import {
  informacionCompletaDelFormulario,
  TITULO_INFORMACION_COMPLETA,
  type CircunstanciasDelFormulario,
  type FilaDeInformacion,
  type TrozoDeInformacion,
} from "@/lib/consentimientos/textos";
import { cn } from "@/lib/utils";

import s from "./informacion-de-tus-datos.module.css";

/**
 * LA INFORMACIÓN DE PROTECCIÓN DE DATOS DEL FORMULARIO PÚBLICO, pintada (3-dic-2026;
 * TEXTOS §1.1, CHECKLIST A-02). Los textos son los de `lib/consentimientos/textos.ts`
 * (`informacionBasicaDelFormulario` y `informacionCompletaDelFormulario`), tal cual:
 * aquí solo se pintan. Dos formas:
 *   · «breve» — la capa corta del formulario, una línea por fila con su título
 *     delante (`formulario-publico.tsx`, antes del botón);
 *   · «tabla» — la tabla entera de su propia página (`PaginaDeInformacionCompleta`,
 *     `/preparar/<entrenador>/privacidad` y su muestra `/formulario-de-muestra/privacidad`).
 * Sin estado: vale en el servidor y en el cliente.
 */

function Trozo({ t }: { t: TrozoDeInformacion }) {
  if (typeof t === "string") return t;
  if ("fuerte" in t) return <strong>{t.fuerte}</strong>;
  return (
    <Link href={t.href} className="underline underline-offset-4">
      {t.enlace}
    </Link>
  );
}

function Trozos({ trozos }: { trozos: FilaDeInformacion["trozos"] }) {
  return trozos.map((t, i) => <Trozo key={i} t={t} />);
}

export function FilasDeInformacion({ filas, forma }: { filas: readonly FilaDeInformacion[]; forma: "breve" | "tabla" }) {
  if (forma === "breve") {
    return (
      <div className={s.breve}>
        {filas.map((f) => (
          <p key={f.titulo}>
            <span className={s.tituloBreve}>{f.titulo}.</span> <Trozos trozos={f.trozos} />
          </p>
        ))}
      </div>
    );
  }
  return (
    <dl className={s.tabla}>
      {filas.map((f) => (
        <div key={f.titulo} className={s.fila}>
          <dt>{f.titulo}</dt>
          <dd>
            <Trozos trozos={f.trozos} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * La página de la información COMPLETA: la abre el enlace de la capa corta en otra
 * pestaña (el formulario se queda como estaba). Las circunstancias son las del
 * formulario de ese entrenador ahora mismo (su nombre, «mi hotel», el correo, la
 * entrega automática), leídas como las lee el formulario.
 */
export function PaginaDeInformacionCompleta({ circunstancias, borrador }: { circunstancias: CircunstanciasDelFormulario; borrador: boolean }) {
  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo={TITULO_INFORMACION_COMPLETA}>Al pedir tu plan para una carrera a {circunstancias.responsable}.</TituloDeEntrada>
      <TarjetaDeEntrada>
        {borrador ? <p className={cn(s.borrador, "mb-3")}>Texto en borrador.</p> : null}
        <FilasDeInformacion filas={informacionCompletaDelFormulario(circunstancias)} forma="tabla" />
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
