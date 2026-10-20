/**
 * El BORRADOR LOCAL del cuestionario de alta: lo escrito se guarda en el
 * `localStorage` del móvil bajo `alta:<código>` para que no se pierda si se
 * cierra la pestaña a medias. Todo con try/catch: el almacenamiento puede
 * faltar o lanzar (navegación privada, cuota, bloqueado), y entonces el
 * formulario sigue funcionando, sin borrador. Lo usa
 * `components/altas/cuestionario-de-alta.tsx`.
 */

const clave = (codigo: string) => `alta:${codigo}`;

function almacen(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Lo guardado para este código, ya leído; `null` si no hay, está roto o el almacén falla. */
export function leerBorrador(codigo: string, s: Pick<Storage, "getItem"> | null = almacen()): unknown {
  try {
    const crudo = s?.getItem(clave(codigo));
    return crudo ? (JSON.parse(crudo) as unknown) : null;
  } catch {
    return null;
  }
}

export function guardarBorrador(codigo: string, valor: unknown, s: Pick<Storage, "setItem"> | null = almacen()): void {
  try {
    s?.setItem(clave(codigo), JSON.stringify(valor));
  } catch {
    /* sin almacenamiento: se sigue sin borrador */
  }
}

export function borrarBorrador(codigo: string, s: Pick<Storage, "removeItem"> | null = almacen()): void {
  try {
    s?.removeItem(clave(codigo));
  } catch {
    /* ídem */
  }
}

/**
 * La marca de «ya lo has enviado» en este móvil. Hace falta para el enlace de
 * GRUPO, que sigue valiendo después de enviar (la base no puede saber que
 * quien lo abre otra vez es el mismo): sin ella, recargar enseñaría el
 * formulario vacío y se mandaría dos veces.
 */
const claveEnviado = (codigo: string) => `alta:${codigo}:enviada`;

export function marcarEnviado(codigo: string, s: Pick<Storage, "setItem"> | null = almacen()): void {
  try {
    s?.setItem(claveEnviado(codigo), "1");
  } catch {
    /* sin almacenamiento: sin marca */
  }
}

export function yaEnviado(codigo: string, s: Pick<Storage, "getItem"> | null = almacen()): boolean {
  try {
    return s?.getItem(claveEnviado(codigo)) === "1";
  } catch {
    return false;
  }
}

/**
 * Mezcla un borrador leído con el valor vacío del formulario, quedándose solo
 * con lo que tiene la misma forma que el vacío (cadena, número, lista, objeto
 * anidado; los campos que arrancan en `null` admiten cualquier cosa que no sea
 * objeto ni lista). Un borrador viejo, roto o a mano no puede hacer caer el
 * formulario: lo que no cuadra se descarta.
 */
export function mezclarConVacio<T extends object>(vacio: T, guardado: unknown): T {
  if (typeof guardado !== "object" || guardado === null || Array.isArray(guardado)) return vacio;
  const g = guardado as Record<string, unknown>;
  const salida: Record<string, unknown> = { ...(vacio as Record<string, unknown>) };
  for (const [k, v0] of Object.entries(vacio)) {
    const v = g[k];
    if (v === undefined) continue;
    if (Array.isArray(v0)) {
      if (Array.isArray(v)) salida[k] = v;
    } else if (v0 === null) {
      const objeto = typeof v === "object" && v !== null && !Array.isArray(v);
      if (k === "tutor") {
        if (v === null || (objeto && typeof (v as { nombre?: unknown }).nombre === "string")) salida[k] = v;
      } else if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") salida[k] = v;
    } else if (typeof v0 === "object") {
      salida[k] = mezclarConVacio(v0, v);
    } else if (typeof v === typeof v0) {
      salida[k] = v;
    }
  }
  return salida as T;
}
