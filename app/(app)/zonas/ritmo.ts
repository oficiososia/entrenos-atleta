/**
 * El teclado numérico del iPhone no trae «:», y un ritmo se escribe «m:ss».
 * El campo lo pone solo al tercer dígito («445» → «4:45», «1030» → «10:30»);
 * con menos de tres deja lo escrito, así en un teclado completo se puede
 * seguir tecleando «4:» a mano. Lo que llega al servidor tiene la misma forma
 * de siempre.
 */
export function conDosPuntos(valor: string): string {
  const limpio = valor.replace(/[^\d:]/g, "");
  const cifras = limpio.replace(/:/g, "").slice(0, 4);
  return cifras.length >= 3 ? `${cifras.slice(0, -2)}:${cifras.slice(-2)}` : limpio;
}
