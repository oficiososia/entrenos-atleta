/**
 * La ENTRADA de una gráfica (o de una cifra) la primera vez que se ve: las
 * reglas puras. El hook que las aplica en el navegador es `useEntraEnPantalla`
 * (`components/ui/entra-en-pantalla.tsx`); lo usan todas las gráficas de
 * `components/actividades/` y `components/analitica/`, y `CifraAnimada`
 * (`components/ui/cifra-animada.tsx`).
 *
 * LA REGLA (25-dic-2026): EL DATO SE DIBUJA POR DEFECTO. Nada se esconde a
 * la espera de entrar: la entrada es un añadido que se pone encima cuando
 * arranca, y solo arranca si va a correr. Antes era al revés (la gráfica
 * nacía con opacidad 0 hasta que un `IntersectionObserver` avisaba, y la cifra
 * en «0») y en un navegador que no pinta cuadros, donde ese aviso no llega
 * nunca, se quedaban así. Es el fallo que dejó sin líneas la Analítica el
 * 23-dic (`components/forma/entrada.ts`).
 *
 * Qué decide este módulo:
 *  · `decidirAlMontar`: si la entrada arranca YA (lo monta el cliente, a la
 *    vista y antes del primer pintado), si arranca AL ASOMAR (está fuera de
 *    la pantalla: se anima cuando empieza a verse) o si no hay entrada. Lo
 *    que el servidor ya pintó y está a la vista NO se anima: el atleta ya lo
 *    ha visto, y borrarlo para volver a dibujarlo sería un parpadeo.
 *  · `ENTRA`: los atributos con que una gráfica marca QUÉ anima cada pieza
 *    (barra que crece, línea que se dibuja, área que aparece). Las reglas CSS
 *    viven en `components/ui/graficas.module.css`.
 *
 * Con `prefers-reduced-motion` no hay entrada.
 */

/**
 * Lo que dura la entrada entera, en ms. Es el MAYOR de los tiempos de
 * `graficas.module.css` (la línea, 560 ms): al pasar, se quita el
 * atributo y la gráfica queda como si nunca se hubiera animado — lo que entre
 * después (otra serie, otra medida) ya no repite la entrada.
 */
export const DURACION_DE_ENTRADA_MS = 600;

/**
 * `quieta`: sin entrada. `ya`: arranca al montar. `al-asomar`: se vigila y
 * arranca cuando empieza a verse; mientras tanto está DIBUJADA, como siempre.
 */
export type DecisionAlMontar = "quieta" | "ya" | "al-asomar";

/**
 * ¿Hay entrada, y cuándo arranca?
 *
 * @param hayObservador  el navegador tiene `IntersectionObserver` (solo hace
 *   falta para lo que está fuera de la pantalla).
 * @param reducirMovimiento  `prefers-reduced-motion: reduce`.
 * @param nacioHidratando  la pintó el servidor (y React solo la hidrata).
 * @param visibleYa  algún trozo está ya dentro de la ventana.
 * @param yaEntro  esta misma gráfica (por su clave) ya entró antes y se ha
 *   vuelto a montar —p. ej. el panel de picos, que remonta al cambiar de
 *   periodo—: no repite.
 */
export function decidirAlMontar({
  hayObservador,
  reducirMovimiento,
  nacioHidratando,
  visibleYa,
  yaEntro,
}: {
  hayObservador: boolean;
  reducirMovimiento: boolean;
  nacioHidratando: boolean;
  visibleYa: boolean;
  yaEntro: boolean;
}): DecisionAlMontar {
  if (reducirMovimiento || yaEntro) return "quieta";
  // A la vista: si la pintó el servidor, el atleta ya la está viendo y no se
  // repinta; si la monta el cliente, entra ahora, antes del primer pintado.
  if (visibleYa) return nacioHidratando ? "quieta" : "ya";
  // Fuera de la pantalla: nadie la ha visto. Entra cuando asome.
  return hayObservador ? "al-asomar" : "quieta";
}

/**
 * ¿El reloj de las animaciones va al día? `reloj` es
 * `document.timeline.currentTime`, que solo avanza cuando el navegador pinta;
 * `ahora`, `performance.now()`. Si va por detrás más de `margen` ms, el
 * navegador no está pintando y una animación se quedaría en su primer
 * fotograma: no se arranca.
 */
export function relojAlDia(ahora: number, reloj: number | null | undefined, margen: number): boolean {
  return typeof reloj === "number" && ahora - reloj <= margen;
}

/** ¿Algún trozo del rectángulo cae dentro de la ventana? */
export function rectanguloVisible(
  r: { top: number; bottom: number; left: number; right: number },
  ancho: number,
  alto: number,
): boolean {
  return r.bottom > 0 && r.top < alto && r.right > 0 && r.left < ancho;
}

/** Fracción de una pieza que tiene que verse para que cuente como «en pantalla» (`haEntrado`). */
export const UMBRAL_DE_ENTRADA = 0.3;

/**
 * ¿Ya está «en pantalla»? El 30 % a la vista, o media ventana si es más alta
 * que tres. Ya NO lo usa la entrada de las gráficas ni la de las cifras (que
 * arrancan al asomar, porque están dibujadas desde el principio): lo usa el
 * plan de carrera (`components/preparacion-carrera/capas-del-informe.tsx`),
 * que tiene su propio observador.
 */
export function haEntrado(fraccionVisible: number, altoVisible: number, altoVentana: number): boolean {
  if (fraccionVisible >= UMBRAL_DE_ENTRADA) return true;
  return altoVentana > 0 && altoVisible >= altoVentana / 2;
}

/**
 * Las marcas de cada pieza animable. Se esparcen en el elemento:
 * `<rect {...ENTRA.barra} …/>`, `<path {...ENTRA.linea} …/>`.
 *
 *  · `barra`: crece de abajo arriba (`scale` vertical desde su base).
 *  · `barraHorizontal`: crece de izquierda a derecha (barras apiladas en HTML).
 *  · `linea`: se dibuja con `stroke-dashoffset`; lleva `pathLength="1"` para
 *    no tener que medirla. SOLO para trazos continuos y que escalan con el
 *    dibujo: en uno discontinuo el guion se perdería, y con
 *    `vector-effect="non-scaling-stroke"` Chromium ignora `pathLength` (medido
 *    el 30-oct: con la mitad del recorrido pinta casi la línea entera). Esos
 *    van como `area`.
 *  · `area`: aparece con un fundido (áreas, puntos, líneas discontinuas).
 */
export const ENTRA = {
  barra: { "data-entra": "barra" },
  barraHorizontal: { "data-entra": "barra-h" },
  linea: { "data-entra": "linea", pathLength: 1 },
  area: { "data-entra": "area" },
} as const;
