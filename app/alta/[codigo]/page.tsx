import type { Metadata } from "next";

import { CuestionarioDeAlta } from "@/components/altas/cuestionario-de-alta";
import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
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
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Este enlace aún no está disponible." />
      </MarcoDeEntrada>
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
      <MarcoDeEntrada ancho="ancho">
        <CuestionarioDeAlta codigo={codigo.toLowerCase()} precarga={precarga} deGrupo={deGrupo === true} />
      </MarcoDeEntrada>
    );
  }

  if (estado === "enviada") {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Ya lo has enviado." />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
            Si necesitas cambiar algo, díselo a tu entrenador.
          </p>
          <EnlaceDeEntrada href="/login">Entrar</EnlaceDeEntrada>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }

  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo={estado ? NO_VALE[estado] : "No se ha podido comprobar el enlace."} />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
          {estado ? "Pide otro a tu entrenador." : "Vuelve a intentarlo en un rato."}
        </p>
        <EnlaceDeEntrada href="/alta" variante="outline">
          Tengo un código
        </EnlaceDeEntrada>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
