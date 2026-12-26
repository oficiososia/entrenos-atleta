import type { Metadata } from "next";

import Link from "next/link";

import { CuestionarioDeAlta } from "@/components/altas/cuestionario-de-alta";
import {
  BotoneraDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  VolverDeEntrar,
  botonPrincipalDeEntrar,
  botonSecundarioDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { IR_AL_DETALLE, VOLVER } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import { altaDisponible } from "@/lib/altas/cuestionario";
import { esDeGrupo, estadoDelCodigo, precargaParaCompletar } from "@/lib/altas/enviar";
import { createClient } from "@/lib/supabase/server";

/**
 * `/alta/<código>` — el CUESTIONARIO DE ALTA que el atleta rellena sin cuenta
 * con el enlace que le pasa su entrenador. Pregunta el código a la base
 * (`validar_codigo_alta`, como `anon`): vigente → el formulario; si no, por qué
 * no vale. Lo enviado lo verifica el entrenador en su lista de atletas antes
 * de crear la ficha. Al atleta de un grupo (`alta_es_de_grupo`) no se le
 * preguntan días, gimnasio ni piscina: los pone el grupo.
 *
 * Con las pantallas de Entrar (23-dic-2026): los pasos 2 y 3 del alta. Qué se
 * comprueba y qué se enseña en cada estado del código no ha cambiado.
 */

export const metadata: Metadata = {
  title: "Alta",
  robots: { index: false, follow: false },
};

const NO_VALE: Record<string, string> = {
  caducada: "Este enlace ha caducado.",
  usada: "Este enlace ya se ha usado.",
  no_existe: "Este enlace o código no vale.",
  revocada: "Este enlace ya no vale.",
};

export default async function AltaConCodigoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!altaDisponible()) {
    return (
      <PantallaDeEntrar>
        <TituloDeEntrar titulo="Este enlace aún no está disponible." />
      </PantallaDeEntrar>
    );
  }
  const supabase = await createClient();
  const estado = await estadoDelCodigo(supabase, codigo);

  if (estado === "vigente") {
    // Un enlace «para completar» trae ya el nombre, los apellidos y el email de su ficha.
    const [precarga, deGrupo] = await Promise.all([
      precargaParaCompletar(supabase, codigo),
      // Si no se puede preguntar, se pregunta todo: la base lo vacía igual al enviar si es de grupo.
      esDeGrupo(supabase, codigo),
    ]);
    return (
      <PantallaDeEntrar ancha>
        <CuestionarioDeAlta codigo={codigo.toLowerCase()} precarga={precarga} deGrupo={deGrupo === true} />
      </PantallaDeEntrar>
    );
  }

  if (estado === "enviada") {
    return (
      <PantallaDeEntrar>
        <TituloDeEntrar titulo="Ya lo has enviado.">Si necesitas cambiar algo, díselo a tu entrenador.</TituloDeEntrar>
        <BotoneraDeEntrar>
          <Link
            href="/login"
            transitionTypes={IR_AL_DETALLE}
            className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}
          >
            Iniciar sesión
          </Link>
        </BotoneraDeEntrar>
      </PantallaDeEntrar>
    );
  }

  return (
    <PantallaDeEntrar>
      <VolverDeEntrar href="/bienvenida" />
      <TituloDeEntrar titulo={estado ? NO_VALE[estado] : "No se ha podido comprobar el enlace."}>
        {estado ? "Pide otro a tu entrenador." : "Vuelve a intentarlo en un rato."}
      </TituloDeEntrar>
      <BotoneraDeEntrar>
        <Link href="/alta" transitionTypes={VOLVER} className={botonSecundarioDeEntrar}>
          Tengo un código
        </Link>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
