import type { Metadata } from "next";

import { PaginaDeInformacionCompleta } from "@/components/preparacion-carrera/informacion-de-tus-datos";
import { TEXTOS_PUBLICOS_SON_BORRADOR } from "@/lib/consentimientos/textos";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { HOTEL_EN_EL_FORMULARIO_PUBLICO } from "@/lib/preparacion-carrera/formulario";
import { exigirFormularioDelEntrenador } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirFormularioDelEntrenador`). */
export const instant = false;

/**
 * `/preparar/<entrenador>/privacidad` — LA INFORMACIÓN COMPLETA de protección de
 * datos del formulario de ESE entrenador (TEXTOS §1.1; CHECKLIST A-02, 3-dic-2026):
 * la que la capa corta del formulario enlaza y abre en otra pestaña. Las mismas
 * circunstancias que el formulario (su nombre de la base, «mi hotel», el correo, su
 * entrega automática), leídas igual. Con su formulario apagado, 404 (el proxy, que
 * la trata como `/preparar/<entrenador>/<carrera>`, y otra vez aquí). Sin indexar.
 */

export const metadata: Metadata = { title: "Tus datos al preparar tu carrera", robots: { index: false, follow: false } };

export default async function InformacionCompletaPage({ params }: { params: Promise<{ entrenador: string }> }) {
  const { entrenador } = await params;
  const c = await exigirFormularioDelEntrenador(await createClient(), entrenador);
  return (
    <PaginaDeInformacionCompleta
      circunstancias={{ responsable: c.responsable, contacto: c.contacto, conHotel: HOTEL_EN_EL_FORMULARIO_PUBLICO, conCorreo: enviadorDelEntorno().real, entregaAutomatica: c.entregaAutomatica, conRetraso: c.conRetraso }}
      borrador={TEXTOS_PUBLICOS_SON_BORRADOR}
    />
  );
}
