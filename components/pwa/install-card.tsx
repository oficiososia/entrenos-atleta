"use client";

import { Smartphone } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { FormaDeInstalar, useInstalacion } from "./instalar";

/**
 * Tarjeta «Instala la app» de `/ajustes`: el camino de vuelta para quien eligió
 * «Seguir en el navegador» en la puerta de instalar. La lógica (instalada,
 * plataforma, botón o pasos) es la de la puerta: `./instalar.tsx`. Instalada,
 * no se pinta.
 */
export function InstallCard() {
  const { estado, plataforma, puedeInstalar, instalar } = useInstalacion();
  if (estado !== "sin-instalar") return null;

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Smartphone className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <CardTitle>Instala la app</CardTitle>
          {/* 60ch (`--layout-measure-desc`): el tope de una descripción bajo un título. */}
          <CardDescription className="sm:max-w-[var(--layout-measure-desc)]">
            Se abre a pantalla completa, se actualiza sola y es lo que permite recibir los avisos de entrenos.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <FormaDeInstalar plataforma={plataforma} puedeInstalar={puedeInstalar} instalar={instalar} />
      </CardContent>
    </Card>
  );
}
