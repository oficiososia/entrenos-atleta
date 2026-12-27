import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Compartido, nombreCompartido, Pantalla } from "@/components/layout/transiciones";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de `/preparar-carrera`: el mismo arriba y la silueta de las listas, para que nada salte. */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.pantalla}>
            {/* La cabecera entera, con su texto y el sitio de la vuelta: es la otra punta del botón de Objetivos. */}
            <Compartido nombre={nombreCompartido.prepararCarrera} seAbre>
              <header className={`cabecera-marca ${s.cabecera}`}>
                <div className="-mt-3 mb-1 h-11" aria-hidden />
                <h1 className={s.titulo}>Preparar carrera</h1>
                <p className={s.descripcion}>Tu informe para el día, preparado por tu entrenador: comer y beber, ritmo, avituallamientos y los días previos.</p>
              </header>
            </Compartido>
            <div className={s.columnas}>
              <Skeleton className="h-40 w-full rounded-[var(--radius-tarjeta)]" />
              <Skeleton className="h-72 w-full rounded-[var(--radius-tarjeta)]" />
            </div>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
