/**
 * La ENTRADA de una gráfica (o de una cifra) la primera vez que se ve: las
 * reglas puras. El hook que las aplica en el navegador es `useEntraEnPantalla`
 * (`components/ui/entra-en-pantalla.tsx`); lo usan todas las gráficas de
 * `components/actividades/` y `components/analitica/`, y `CifraAnimada`
 * (`components/ui/cifra-animada.tsx`).
 *
 * Qué decide este módulo:
 *  · `decidirAlMontar`: si al montar se ESCONDE para entrar luego o se queda
 *    tal cual. Lo que el servidor ya pintó y está a la vista NO se anima: el
 *    atleta ya lo ha visto, y borrarlo para volver a dibujarlo sería un
 *    parpadeo. Sí se anima lo que monta el cliente (al navegar) y lo que el
 *    servidor pintó fuera de la pantalla (nadie lo ha visto todavía).
 *  · `haEntrado`: cuándo cuenta como «en pantalla» (umbral 0,3).
 *  · `ENTRA`: los atributos con que una gráfica marca QUÉ anima cada pieza
 *    (barra que crece, línea que se dibuja, área que aparece). Las reglas CSS
 *    viven en `components/ui/entra-en-pantalla.module.css`.
 *
 * Sin `IntersectionObserver` (servidor, navegador viejo), con
 * `prefers-reduced-motion` o con el reloj de las animaciones parado (una
 * página que no pinta cuadros: ni el observador ni la animación llegarían),
 * la gráfica se pinta directa y no se esconde nunca.
 */

/** Fracción de la gráfica que tiene que verse para que entre. */
export const UMBRAL_DE_ENTRADA = 0.3;

/**
 * Lo que dura la entrada entera, en ms. Es el MAYOR de los tiempos de
 * `entra-en-pantalla.module.css` (la línea, 560 ms): al pasar, se quita el
 * atributo y la gráfica queda como si nunca se hubiera animado — lo que entre
 * después (otra serie, otra medida) ya no repite la entrada.
 */
export const DURACION_DE_ENTRADA_MS = 600;

export type DecisionAlMontar = "quieta" | "espera";

/**
 * ¿Se esconde para entrar o se queda como está?
 *
 * @param hayObservador  el navegador tiene `IntersectionObserver`.
 * @param reducirMovimiento  `prefers-reduced-motion: reduce`.
 * @param relojAlDia  el reloj de las animaciones avanza (el navegador pinta
 *   cuadros). Si no, esconderla sería dejarla vacía: nadie vendría a enseñarla.
 * @param nacioHidratando  la pintó el servidor (y React solo la hidrata).
 * @param visibleYa  algún trozo está ya dentro de la ventana.
 * @param yaEntro  esta misma gráfica (por su clave) ya entró antes y se ha
 *   vuelto a montar —p. ej. el panel de picos, que remonta al cambiar de
 *   periodo—: no repite.
 */
export function decidirAlMontar({
  hayObservador,
  reducirMovimiento,
  relojAlDia,
  nacioHidratando,
  visibleYa,
  yaEntro,
}: {
  hayObservador: boolean;
  reducirMovimiento: boolean;
  relojAlDia: boolean;
  nacioHidratando: boolean;
  visibleYa: boolean;
  yaEntro: boolean;
}): DecisionAlMontar {
  if (!hayObservador || reducirMovimiento || !relojAlDia || yaEntro) return "quieta";
  // El servidor ya la pintó y el atleta la está viendo: no se repinta.
  if (nacioHidratando && visibleYa) return "quieta";
  return "espera";
}

/** ¿Algún trozo del rectángulo cae dentro de la ventana? */
export function rectanguloVisible(
  r: { top: number; bottom: number; left: number; right: number },
  ancho: number,
  alto: number,
): boolean {
  return r.bottom > 0 && r.top < alto && r.right > 0 && r.left < ancho;
}

/**
 * ¿Ya está «en pantalla»? Lo normal es el 30 % de la gráfica a la vista. Una
 * gráfica más alta que tres ventanas nunca llegaría a ese 30 %, así que basta
 * también con que ocupe media ventana.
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
