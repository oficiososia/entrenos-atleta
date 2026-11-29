"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";

import { PreguntasDelInforme } from "./preguntas-del-informe";

export type EstadoDeMiInforme = { error: string } | null;

/**
 * El formulario del atleta de Nexo para su informe: las preguntas comunes, el
 * descargo corto (TEXTOS §4.1) y el enlace al punto de la política
 * (TEXTOS §7). Sin casilla comercial. Valida en el cliente con la MISMA
 * lectura que el servidor (`respuestasDelFormulario`) para no perder lo
 * escrito; la acción vuelve a validarlo y, si va bien, se lo pide a su
 * entrenador y vuelve a la lista.
 */
export function FormularioDeMiInforme({
  accion,
  catalogoId,
  carreraId,
  triatlon,
  productos,
}: {
  accion: (prev: EstadoDeMiInforme, datos: FormData) => Promise<EstadoDeMiInforme>;
  catalogoId: string;
  carreraId: string | null;
  triatlon: boolean;
  /** El catálogo de productos para «Lo que vas a tomar en carrera» (`null`: no se pudo leer; solo la entrada libre). */
  productos: readonly ProductoDeNutricion[] | null;
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const [errores, setErrores] = useState<{ tiempo_objetivo?: string; marca?: string; productos?: string }>({});
  return (
    <form
      action={enviar}
      noValidate
      className="grid gap-6"
      onSubmit={(e) => {
        const leido = respuestasDelFormulario(new FormData(e.currentTarget));
        setErrores(leido.errores);
        if (!leido.respuestas) e.preventDefault();
      }}
    >
      <input type="hidden" name="catalogo_id" value={catalogoId} />
      {carreraId ? <input type="hidden" name="carrera_id" value={carreraId} /> : null}
      <PreguntasDelInforme errores={errores} triatlon={triatlon} productos={productos} />
      <p className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">
        Pauta orientativa general, basada en consensos científicos publicados. <strong>No es consejo médico, dietético ni sanitario</strong> y no sustituye a tu médico ni a un dietista-nutricionista.{" "}
        <Link href="/privacidad#preparar-carrera" className="underline underline-offset-4">
          Cómo se usan tus datos
        </Link>
        .
      </p>
      {estado?.error ? (
        <p role="alert" className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-danger-text)]">
          {estado.error}
        </p>
      ) : null}
      <Button type="submit" variant="oro" size="grande" disabled={enviando}>
        {enviando ? "Enviando…" : "Pedírselo a mi entrenador"}
      </Button>
    </form>
  );
}
