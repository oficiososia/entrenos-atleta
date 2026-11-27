import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto del formulario del informe. */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.pantalla}>
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-[520px] w-full rounded-[var(--radius-tarjeta)]" />
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
