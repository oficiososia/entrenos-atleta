/**
 * El modelo de IA de cada tarea de la app del atleta, en UN sitio.
 *
 * Regla del dueño (26-oct-2026): la mejor IA por calidad/precio en cada caso,
 * del proveedor que sea. Por eso todas las llamadas van por Vercel AI Gateway
 * con el modelo como texto `"proveedor/modelo"`: cambiar de modelo o de
 * proveedor es cambiar una línea de aquí. En Vercel el Gateway se autentica
 * solo (OIDC); en local hace falta `AI_GATEWAY_API_KEY` o `vercel env pull`.
 *
 * Al añadir una tarea, se elige su modelo midiendo calidad y precio, no por
 * costumbre.
 */
export const MODELO_POR_TAREA = {
  /**
   * Buscador libre de «Dónde entrenar»: una frase corta a un JSON pequeño,
   * solo cuando las reglas no la entienden. Haiku 5.5 (0,10 $ / 0,50 $ por
   * millón de tokens) es el más barato con la calidad que pide. Lo llama
   * `lib/rutas/interpretar-con-ia.ts`.
   */
  busquedaDondeEntrenar: "anthropic/claude-haiku-5-5",
} as const;
