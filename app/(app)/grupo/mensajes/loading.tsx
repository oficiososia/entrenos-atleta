import { EsqueletoDeConversaciones } from "@/components/chat/lista-de-conversaciones";
import { CabeceraDelGrupo } from "@/components/grupo/cabecera-del-grupo";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";

import styles from "@/components/grupo/pulso.module.css";

/**
 * El esqueleto de «Mensajes»: la cabecera y el segmentado ya en su sitio (no
 * dependen de los datos) y las dos filas en hueso, con la forma de las reales.
 */
export default function MensajesLoading() {
  return (
    <Pantalla>
      <Page>
        <div className={styles.pantalla} aria-busy="true" aria-label="Cargando tus mensajes…">
          <CabeceraDelGrupo nombre={<span className={`esqueleto ${styles.hueso} inline-block h-4 w-32 align-middle`} />} conBotones={false} selector={<SelectorDeVista vista="mensajes" />} />
          <EsqueletoDeConversaciones />
        </div>
      </Page>
    </Pantalla>
  );
}
