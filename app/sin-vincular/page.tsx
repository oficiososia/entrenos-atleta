import Link from "next/link";
import { UserX } from "lucide-react";

import { logoutAction } from "../(auth)/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotLinkedPage() {
  return (
    // `flex-1` en vez de `min-h-svh`, por lo mismo que en `app/not-found.tsx`:
    // el `<body>` del layout raíz ya es `min-h-full flex flex-col` y pedir aquí
    // otra vez la altura de la ventana suma dos medidas que ni siquiera son la
    // misma (`svh` es el viewport pequeño; el `%` del body, el grande). Como
    // hijo de un flex en columna, `flex-1` ocupa lo que sobra y el contenido
    // sigue centrado respecto a la ventana entera.
    <div className="flex flex-1 items-center justify-center bg-[color:var(--color-bg)] px-6 py-12 text-[color:var(--color-fg)]">
      <div className="w-full max-w-md">
        <EmptyState
          icon={<UserX className="size-6" aria-hidden />}
          title="Cuenta sin vincular"
          description="Tu cuenta existe pero todavía no está vinculada a ningún atleta. Pide a tu entrenador que te dé de alta con este mismo email y vuelve a intentarlo."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/"
                // Copia manual del estilo de botón: se quedaba en 36 px, por
                // debajo del mínimo táctil. `h-11` da los 44 px en móvil y
                // `sm:h-9` devuelve la densidad en escritorio.
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] bg-transparent px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)] lg:h-9"
              >
                Reintentar
              </Link>
              <form action={logoutAction}>
                <Button type="submit" variant="brand" size="md" formAware>
                  Salir
                </Button>
              </form>
            </div>
          }
        />
      </div>
    </div>
  );
}
