/**
 * EL .FIT DE LO QUE SUBE EL ATLETA. Garmin Connect, con «Exportar archivo
 * original», no baja el .FIT: baja un .zip con el .FIT dentro. Pedirle que lo
 * descomprima en el móvil es fricción que no hace falta, así que aquí se
 * aceptan tres cosas:
 *
 *   · un `.fit` tal cual;
 *   · un `.zip` con UN .fit dentro (con varios no se elige uno a ciegas: se
 *     le dice que los suba sueltos, que se pueden elegir varios a la vez);
 *   · un `.fit.gz` (algunas exportaciones masivas los comprimen así).
 *
 * A mano y sin librería, con `node:zlib` (como `abrirZip` de la app del
 * entrenador, `lib/workouts/tp-zip.ts`): los tamaños se leen del DIRECTORIO
 * CENTRAL (los de la cabecera local mienten si el ZIP se escribió en
 * streaming) y lo descomprimido tiene tope (`maxOutputLength`): un ZIP bomba
 * se para ahí. Solo en el servidor.
 */
import "server-only";

import { gunzipSync, inflateRawSync } from "node:zlib";

import { FitNoValido, TAMANO_MAXIMO_FIT } from "./leer-fit";

const FIRMA_EOCD = 0x06054b50;
const FIRMA_CENTRAL = 0x02014b50;
const FIRMA_LOCAL = 0x04034b50;

const esZip = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const esGzip = (b: Uint8Array) => b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b;

function descomprimir(f: () => Buffer): Uint8Array {
  try {
    return new Uint8Array(f());
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ERR_BUFFER_TOO_LARGE" || /larger than|maxOutputLength/i.test(String(e))) {
      throw new FitNoValido("demasiado_grande");
    }
    throw new FitNoValido("danado", String(e));
  }
}

/** El `.fit` de un ZIP. Lanza `FitNoValido` si no hay, si hay más de uno o si no se puede abrir. */
export function fitDelZip(zip: Uint8Array): Uint8Array {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // El fin del directorio central: en los últimos 22 + 65 535 bytes (comentario).
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === FIRMA_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new FitNoValido("danado", "zip sin directorio central");
  const entradas = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  let sacar: (() => Uint8Array) | null = null;
  for (let n = 0; n < entradas; n++) {
    if (p + 46 > zip.length || v.getUint32(p, true) !== FIRMA_CENTRAL) throw new FitNoValido("danado", "zip roto");
    const metodo = v.getUint16(p + 10, true);
    const comprimido = v.getUint32(p + 20, true);
    const original = v.getUint32(p + 24, true);
    const largoNombre = v.getUint16(p + 28, true);
    const largoExtra = v.getUint16(p + 30, true);
    const largoComentario = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + largoNombre));
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (!/\.fit$/i.test(nombre) || nombre.startsWith("__MACOSX/")) continue;
    if (sacar) throw new FitNoValido("zip_con_varias");
    if (original > TAMANO_MAXIMO_FIT) throw new FitNoValido("demasiado_grande");
    if (local + 30 > zip.length || v.getUint32(local, true) !== FIRMA_LOCAL) throw new FitNoValido("danado", "zip roto");
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const datos = zip.subarray(inicio, inicio + comprimido);
    if (metodo !== 0 && metodo !== 8) throw new FitNoValido("danado", `zip con método ${metodo}`);
    sacar = metodo === 0 ? () => datos.slice() : () => descomprimir(() => inflateRawSync(datos, { maxOutputLength: TAMANO_MAXIMO_FIT }));
  }
  if (sacar) return sacar();
  throw new FitNoValido("no_es_fit", "el zip no trae ningún .fit");
}

/** Los bytes del .FIT de lo subido (`.fit`, `.zip` o `.fit.gz`). */
export function bytesDelFit(subido: Uint8Array): Uint8Array {
  if (esZip(subido)) return fitDelZip(subido);
  if (esGzip(subido)) return descomprimir(() => gunzipSync(subido, { maxOutputLength: TAMANO_MAXIMO_FIT }));
  return subido;
}

/** ¿Tiene un nombre que se acepta? */
export function nombreAceptado(nombre: string): boolean {
  return /\.(fit|zip|fit\.gz)$/i.test(nombre);
}
