/**
 * creditos.ts — QUIÉN hizo cada demostración que servimos y con qué licencia.
 *
 * GENERADO desde `entrenos-archivo/2026-12-21-videos-ejercicios/atribucion.json`
 * (ver su ATRIBUCION.md). Las dos licencias (CC BY-SA 4.0 de wger y 3.0 de
 * Everkinetic) obligan a citar autor y licencia JUNTO a la media e indicar que se
 * ha modificado: por eso el crédito se pinta debajo de cada demostración.
 *
 * Solo vale para nuestros bucles, que el entrenador sube con su nombre
 * `<carpeta>.cc-by-sa.mp4` (la clave de aquí): si sube su propio vídeo, la app
 * lo guarda como `media.<ext>` y el crédito no se aplica.
 */

export interface CreditoDeMedia {
  /** «Goulart», «Everkinetic». */
  autor: string;
  /** «wger.de», «Wikimedia Commons». */
  sitio: string;
  licencia: string;
  licenciaUrl: string;
  /** Ficha de origen. */
  origenUrl: string;
  /** Qué le hicimos: lo exige la licencia. */
  cambio: "recortado" | "animado";
}

export const CREDITOS: Readonly<Record<string, CreditoDeMedia>> = {
  sentadilla_trasera: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/615/view/",
    cambio: "recortado",
  },
  prensa_piernas: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/371/view/",
    cambio: "recortado",
  },
  sentadilla_frontal: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/257/view/",
    cambio: "recortado",
  },
  sentadilla_bulgara: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/1706/view/",
    cambio: "recortado",
  },
  zancada_caminando: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/206/view/",
    cambio: "recortado",
  },
  peso_muerto: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/184/view/",
    cambio: "recortado",
  },
  peso_muerto_rumano: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/507/view/",
    cambio: "recortado",
  },
  hip_thrust: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/294/view/",
    cambio: "recortado",
  },
  elevacion_talones_pie: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/622/view/",
    cambio: "recortado",
  },
  elevacion_talones_sentado: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/590/view/",
    cambio: "recortado",
  },
  press_banca: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/73/view/",
    cambio: "recortado",
  },
  press_banca_velocidad: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/73/view/",
    cambio: "recortado",
  },
  press_militar: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/566/view/",
    cambio: "recortado",
  },
  press_mancuernas: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/567/view/",
    cambio: "recortado",
  },
  dominada: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/475/view/",
    cambio: "recortado",
  },
  dominada_asistida: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/477/view/",
    cambio: "recortado",
  },
  remo_barra: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/83/view/",
    cambio: "recortado",
  },
  remo_mancuerna: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/81/view/",
    cambio: "recortado",
  },
  jalon_pecho: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/355/view/",
    cambio: "recortado",
  },
  pull_over_mancuerna: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/161/view/",
    cambio: "recortado",
  },
  step_up_cajon: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl:
      "https://commons.wikimedia.org/wiki/File:Step-ups-1-801x1024.png",
    cambio: "animado",
  },
  elevacion_talones_una_pierna: {
    autor: "Goulart",
    sitio: "wger.de",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    origenUrl: "https://wger.de/exercise/622/view/",
    cambio: "recortado",
  },
  flexiones: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl: "https://commons.wikimedia.org/wiki/File:Push-ups-1.png",
    cambio: "animado",
  },
  plancha_lateral: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl: "https://commons.wikimedia.org/wiki/File:Side-plank-1.png",
    cambio: "animado",
  },
  rueda_abdominal: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl: "https://commons.wikimedia.org/wiki/File:Ab-rollout-1.png",
    cambio: "animado",
  },
  remo_valla: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl: "https://commons.wikimedia.org/wiki/File:Body_row_1.svg",
    cambio: "animado",
  },
  aperturas_hombro: {
    autor: "Everkinetic",
    sitio: "Wikimedia Commons",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    origenUrl:
      "https://commons.wikimedia.org/wiki/File:Back-flyes-with-resistance-bands-1.png",
    cambio: "animado",
  },
};
