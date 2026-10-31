import type { Metadata } from "next";
import Link from "next/link";

import { CuestionarioDeAlta } from "@/components/altas/cuestionario-de-alta";
import { altaDisponible } from "@/lib/altas/cuestionario";
import { esDeGrupo, estadoDelCodigo, precargaParaCompletar } from "@/lib/altas/enviar";
import { createClient } from "@/lib/supabase/server";

import { MarcoDelAlta } from "../marco";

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

/** Lleva a entrar o crear la cuenta, una vez enviado. */
function EnlaceEntrar() {
  return (
    <Link href="/login" className="inline-flex h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium pulsable">
      Entrar
    </Link>
  );
}

const NO_VALE: Record<string, string> = {
  caducada: "Este enlace ha caducado.",
  usada: "Este enlace ya se ha usado.",
  no_existe: "Este enlace no vale.",
  revocada: "Este enlace ya no vale.",
};

export default async function AltaConCodigoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!altaDisponible()) {
    return (
      <MarcoDelAlta>
        <div className="flex flex-col gap-4 pt-8">
          <h1 className="text-2xl font-bold tracking-tight">Este enlace aún no está disponible.</h1>
        </div>
      </MarcoDelAlta>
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
      <MarcoDelAlta>
        <CuestionarioDeAlta codigo={codigo.toLowerCase()} precarga={precarga} deGrupo={deGrupo === true} />
      </MarcoDelAlta>
    );
  }

  if (estado === "enviada") {
    return (
      <MarcoDelAlta>
        <div className="flex flex-col gap-4 pt-8">
          <h1 className="text-2xl font-bold tracking-tight">Ya lo has enviado.</h1>
          <p className="text-[color:var(--color-fg-muted)]">Si necesitas cambiar algo, díselo a tu entrenador.</p>
          <EnlaceEntrar />
        </div>
      </MarcoDelAlta>
    );
  }

  return (
    <MarcoDelAlta>
      <div className="flex flex-col gap-4 pt-8">
        <h1 className="text-2xl font-bold tracking-tight">
          {estado ? NO_VALE[estado] : "No se ha podido comprobar el enlace."}
        </h1>
        <p className="text-[color:var(--color-fg-muted)]">
          {estado ? "Pide otro a tu entrenador." : "Vuelve a intentarlo en un rato."}
        </p>
        <Link href="/alta" className="inline-flex h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium pulsable">
          Tengo un código
        </Link>
      </div>
    </MarcoDelAlta>
  );
}
