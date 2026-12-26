import { marca } from "@/marcas";

import type { ColoresDeBarra } from "./tema";

/**
 * El color de las barras del navegador (`<meta name="theme-color">`) en claro
 * y en oscuro: el FONDO de la app de la marca de este despliegue, para que la
 * barra de estado y la de direcciones sean una con la pantalla. Con estilo
 * iPhone, `#f2f2f7` y negro en Nexo; sin él, el papel y el fondo oscuro.
 */
export const BARRAS_DEL_TEMA: ColoresDeBarra = {
  light: marca.estilo?.superficies.fondo.claro ?? marca.colores.papel,
  dark: marca.estilo?.superficies.fondo.oscuro ?? marca.colores.fondoOscuro,
};
