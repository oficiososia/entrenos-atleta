import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { AvisosEsqueleto } from "@/components/avisos/esqueleto";
import s from "@/components/avisos/avisos.module.css";

/** El esqueleto de la pantalla: la barra y el título de verdad, y la forma de las filas. */
export default function Loading() {
  return (
    <Pantalla>
      <Page className={s.pagina}>
        <AvisosEsqueleto />
      </Page>
    </Pantalla>
  );
}
