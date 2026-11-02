import s from "@/components/analitica/analitica.module.css";

/**
 * El título de Analítica, «Tu progreso», sobre el cielo (Amanecer, 2-nov-2026).
 * Lo pintan la página y su `loading.tsx`, para que la carga y la pantalla
 * tengan el MISMO arriba y nada salte al resolverse. El cielo es `<Cielo>`.
 */
export function TituloDeAnalitica() {
  return (
    <header className={s.cabecera}>
      <h1 className={s.titulo}>Tu progreso</h1>
    </header>
  );
}
