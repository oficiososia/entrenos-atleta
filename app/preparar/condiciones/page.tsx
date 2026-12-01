import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { OPERADOR_MARCA, OPERADOR_NOMBRE } from "@/lib/legal/titular";
import { exigirPaginaPublica, formularioEncendido } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/condiciones` — las condiciones del informe (TEXTOS.md §5, BORRADOR
 * pendiente del abogado, AB-11). Desde un formulario llega con `?de=<dirección>`
 * y nombra a SU entrenador (de la base, como el formulario); sin ella, o con
 * una apagada, «el entrenador al que se lo pides».
 */

export const metadata: Metadata = { title: "Condiciones del informe", robots: { index: false, follow: false } };

export default async function CondicionesPage({ searchParams }: { searchParams: Promise<{ de?: string | string[] }> }) {
  const c = await exigirPaginaPublica();
  const { de } = await searchParams;
  const formulario = typeof de === "string" ? await formularioEncendido(await createClient(), c.secreto, de) : null;
  const responsable = formulario?.nombre ?? "el entrenador al que se lo pides";
  const puntos = [
    ["Qué es.", `Un informe gratuito en PDF para una carrera, preparado por ${responsable} con la plataforma Entrenos, que mantienen ${OPERADOR_NOMBRE} (${OPERADOR_MARCA}). No hay que pagar ni crear cuenta.`],
    ["Qué no es.", "Una pauta orientativa general: no es consejo médico, dietético ni sanitario, ni un plan de entrenamiento individual (lee el recuadro de la portada)."],
    ["Datos de la carrera.", "Salen de fuentes públicas a la fecha que indica el informe. Pueden cambiar: manda el reglamento oficial. Los nombres de las carreras y de sus organizaciones son de sus titulares y se usan solo para identificarlas; el informe no está hecho ni avalado por ellas."],
    ["Inteligencia artificial.", "Parte del texto lo redacta una IA a partir de cifras calculadas con reglas; las cifras no las decide la IA."],
    ["Responsabilidad.", "Se prepara con cuidado, pero no se garantiza que sea exacto ni que sirva para tu caso. Nada de esto limita la responsabilidad por dolo o culpa grave ni tus derechos como consumidor."],
    ["Uso.", "Es para tu uso personal. No lo vendas ni lo publiques como tuyo."],
    ["Ley.", "Ley española; si eres consumidor, los juzgados de tu domicilio."],
  ] as const;
  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo="Condiciones del informe de preparación de carrera" />
      <TarjetaDeEntrada>
        <ol className="grid list-decimal gap-2 pl-5 text-[length:var(--fs-4-5)] leading-snug">
          {puntos.map(([t, d]) => (
            <li key={t}>
              <strong>{t}</strong> {d}
            </li>
          ))}
        </ol>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
