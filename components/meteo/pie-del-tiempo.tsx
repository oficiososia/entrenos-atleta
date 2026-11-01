import styles from "./tiempo.module.css";

/**
 * El pie de TODO lo que enseña el tiempo: el sitio («En Alcobendas» · «Donde
 * estás», `textoDelSitio`) y la atribución obligatoria (CC BY 4.0) enlazada a
 * open-meteo.com. UNO, con el mismo formato y en el mismo lugar en la tarjeta
 * por horas, «Próximos días», la semana del calendario y la vista completa.
 *
 * La atribución llega por prop (`ATRIBUCION_OPEN_METEO_ENLACE`): su módulo es
 * `server-only` y este componente también se pinta en el cliente. Sin hooks.
 */
export function PieDelTiempo({
  sitio,
  atribucion,
  className,
}: {
  sitio: string;
  atribucion: string;
  className?: string;
}) {
  return (
    <p className={className ?? styles.pie}>
      {sitio} ·{" "}
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
        {atribucion}
      </a>
    </p>
  );
}
