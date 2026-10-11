import { CloudOff } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

/**
 * Lo que se pinta cuando una consulta FALLA — y no cuando vuelve vacía.
 *
 * Existe para que «no se pudo leer» y «no hay nada» dejen de ser la misma
 * pantalla. Un `{ data }` sin mirar `error` convierte un timeout o un fallo de
 * red en «aún no tienes entrenos» o en un formulario con los campos en blanco,
 * y el atleta se cree lo que lee: en /zonas, guardar ese formulario vacío
 * habría borrado sus umbrales de verdad.
 *
 * Misma caja que `EmptyState` (para que el hueco mida lo mismo) con otro icono
 * y otro mensaje: el atleta tiene que poder distinguir de un vistazo «esto
 * está vacío» de «esto no ha llegado».
 */
export function LecturaFallida({
  titulo,
  descripcion = "No es que no haya datos: es que no han llegado. Comprueba tu conexión y recarga la página.",
  className,
}: {
  titulo: string;
  descripcion?: string;
  className?: string;
}) {
  return (
    <div role="alert">
      <EmptyState
        icon={<CloudOff className="size-6" aria-hidden />}
        title={titulo}
        description={descripcion}
        className={className}
      />
    </div>
  );
}
