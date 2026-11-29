import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { logoutAction } from "../(auth)/actions";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { requireAthlete } from "@/lib/auth";
import { todayIso } from "@/lib/athlete/agenda";
import { conTutor, leerMisConsentimientos } from "@/lib/consentimientos/mis-consentimientos";
import {
  CONTACTO_CONSENTIMIENTOS,
  NOVEDAD_DE_LA_VERSION,
  TIPOS_DE_CONSENTIMIENTO,
  obligatoriosQueFaltan,
  textoDe,
  type TipoDeConsentimiento,
} from "@/lib/consentimientos/textos";
import { createClient } from "@/lib/supabase/server";

import { FormularioAlEntrar } from "./formulario";

export const metadata: Metadata = { title: "Tus permisos" };

/**
 * `/consentimientos`: lo que se pide AL ENTRAR a quien le falta un
 * consentimiento obligatorio (auditoría 10-nov, R-03: los atletas de antes,
 * los que tenían un texto anterior y las fichas creadas a mano por el
 * entrenador). La manda aquí `app/(app)/layout.tsx`. Fuera del grupo (app)
 * a propósito: sin barra de pestañas no hay forma de saltársela; lo único
 * que se puede hacer sin aceptar es salir. La de la IA va aparte y opcional.
 *
 * Con el marco de entrada (cielo y vidrio), como el acceso y `/sin-vincular`.
 */
export default async function ConsentimientosPage() {
  const athlete = await requireAthlete();
  const lectura = await leerMisConsentimientos(await createClient(), athlete.id);
  const faltan = lectura.ok ? obligatoriosQueFaltan(lectura.estado) : [];
  // Nada que pedir (o no se puede leer): a la app.
  if (!lectura.ok || faltan.length === 0) redirect("/");

  const tutor = conTutor(athlete.birthdate, todayIso());
  const textos = Object.fromEntries(TIPOS_DE_CONSENTIMIENTO.map((t) => [t, textoDe(t, tutor)])) as Record<
    TipoDeConsentimiento,
    string
  >;
  const cambio = faltan.some((t) => lectura.estado[t] !== null);
  // El aviso de una versión NUEVA (la de la política de 29-nov): qué ha cambiado, con su enlace.
  const novedades = faltan.filter((t) => lectura.estado[t] !== null && NOVEDAD_DE_LA_VERSION[t]);

  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Antes de seguir">
        {cambio
          ? "Hemos cambiado el texto de tus permisos. Léelo y acéptalo para seguir."
          : "Necesitamos tu permiso para que tu entrenador te entrene con Nexo."}
      </TituloDeEntrada>
      <TarjetaDeEntrada>
        {novedades.map((t) => (
          <p key={t} className="text-[length:var(--fs-4)]">
            {NOVEDAD_DE_LA_VERSION[t]}{" "}
            <Link href="/privacidad#preparar-carrera" className="font-semibold underline underline-offset-2">
              Leer la política
            </Link>
          </p>
        ))}
        <FormularioAlEntrar faltan={faltan} textos={textos} preguntaIa={lectura.estado.ia_salud === null} />
        <p className="text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">
          ¿Dudas o no estás de acuerdo? Escribe a {CONTACTO_CONSENTIMIENTOS} o habla con tu entrenador.
        </p>
        <form action={logoutAction}>
          <Button type="submit" variant="outline" size="grande" formAware>
            Salir
          </Button>
        </form>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
