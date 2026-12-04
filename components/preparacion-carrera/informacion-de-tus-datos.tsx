import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import {
  informacionCompletaDelFormulario,
  TITULO_INFORMACION_COMPLETA,
  type CircunstanciasDelFormulario,
  type FilaDeInformacion,
  type TrozoDeInformacion,
} from "@/lib/consentimientos/textos";

import s from "./informacion-de-tus-datos.module.css";

/**
 * LA INFORMACIÓN DE PROTECCIÓN DE DATOS DEL FORMULARIO PÚBLICO, pintada (TEXTOS §1.1,
 * CHECKLIST A-02; por capas, art. 11 LOPDGDD). Los textos son los de
 * `lib/consentimientos/textos.ts` (`primeraCapaDelFormulario` e
 * `informacionCompletaDelFormulario`), tal cual: aquí solo se pintan.
 *   · `Trozos` — la primera capa, UNA línea del formulario (`formulario-publico.tsx`);
 *   · `FilasDeInformacion` — la tabla entera de su propia página (`PaginaDeInformacionCompleta`,
 *     `/preparar/<entrenador>/privacidad` y su muestra `/formulario-de-muestra/privacidad`).
 * Sin estado: vale en el servidor y en el cliente.
 */

/** Un enlace de la información: en el formulario se abre en OTRA pestaña (si no, volver lo dejaba vacío). */
function Trozo({ t, enOtraPestana }: { t: TrozoDeInformacion; enOtraPestana: boolean }) {
  if (typeof t === "string") return t;
  if ("fuerte" in t) return <strong>{t.fuerte}</strong>;
  return (
    <Link href={t.href} className="underline underline-offset-4" {...(enOtraPestana ? { target: "_blank", rel: "noopener" } : {})}>
      {t.enlace}
      {enOtraPestana ? <span className="sr-only"> (se abre en otra pestaña)</span> : null}
    </Link>
  );
}

export function Trozos({ trozos, enOtraPestana = false }: { trozos: FilaDeInformacion["trozos"]; enOtraPestana?: boolean }) {
  return trozos.map((t, i) => <Trozo key={i} t={t} enOtraPestana={enOtraPestana} />);
}

export function FilasDeInformacion({ filas }: { filas: readonly FilaDeInformacion[] }) {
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
 * La página de la información COMPLETA: la abre el enlace de la primera capa en otra
 * pestaña (el formulario se queda como estaba). Las circunstancias son las del
 * formulario de ese entrenador ahora mismo (su nombre, «mi hotel», el correo, la
 * entrega automática), leídas como las lee el formulario.
 */
export function PaginaDeInformacionCompleta({ circunstancias }: { circunstancias: CircunstanciasDelFormulario }) {
  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo={TITULO_INFORMACION_COMPLETA}>Al pedir tu plan para una carrera a {circunstancias.responsable}.</TituloDeEntrada>
      <TarjetaDeEntrada>
        <FilasDeInformacion filas={informacionCompletaDelFormulario(circunstancias)} />
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
