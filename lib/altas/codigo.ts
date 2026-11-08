/**
 * El código de alta tal como lo teclea el atleta → el que se busca en la base.
 * Lo usa `irAlCodigo` (`app/alta/actions.ts`). El atleta lo copia a mano de un
 * mensaje, así que puede traer mayúsculas, espacios o guiones: se normaliza a
 * minúsculas y solo letras y cifras (como se guardan). Aparte, `lo_tecleado`
 * conserva lo que escribió para devolvérselo en el campo si el código no vale.
 */

export function normalizarCodigo(crudo: string): string {
  return crudo
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 32);
}

/** Lo que escribió, recortado, para volver a ponerlo en el campo (sin tocar mayúsculas ni guiones). */
export function codigoTecleado(crudo: string): string {
  return crudo.trim().slice(0, 40);
}
