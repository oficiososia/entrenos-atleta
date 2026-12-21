import type { ErrorDeLectura } from "./leer-fit";

/** Lo que lee el atleta cuando su fichero no vale: qué pasa y qué hacer. */
export function mensajeDeFitNoValido(motivo: ErrorDeLectura): string {
  switch (motivo) {
    case "vacio":
      return "El fichero está vacío. Vuelve a exportarlo.";
    case "demasiado_grande":
      return "El fichero es demasiado grande (4 MB como mucho). Sube solo esa actividad.";
    case "no_es_fit":
      return "No es un .FIT. Exporta el archivo original de la actividad (.fit o .zip).";
    case "danado":
      return "El fichero está incompleto o dañado. Vuelve a descargarlo.";
    case "sin_actividad":
      return "El fichero no trae una actividad de al menos un minuto.";
    case "varias_sesiones":
      return "Es un multideporte. Por ahora, sube cada deporte por separado.";
  }
}
