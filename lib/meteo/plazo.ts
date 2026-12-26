/**
 * Un PLAZO para enseñar algo que depende de un servicio de fuera, sin
 * cancelarlo: `null` si no llega a tiempo, y la promesa sigue por su cuenta
 * (quien llama decide si la deja acabar con `after`). Puro.
 */
export async function antesDe<T>(promesa: Promise<T>, ms: number): Promise<T | null> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<null>((resolver) => {
    reloj = setTimeout(() => resolver(null), ms);
  });
  try {
    return await Promise.race([promesa, plazo]);
  } finally {
    clearTimeout(reloj);
  }
}

/**
 * Lo que TARDÓ DE MÁS hace poco, para no volver a esperarlo entero en la
 * siguiente visita. En la memoria del proceso: otra instancia del servidor
 * esperará su plazo una vez. `ahora` se inyecta en los tests.
 */
export function memoriaDeLentos(duraMs: number, ahora: () => number = () => Date.now()) {
  const hasta = new Map<string, number>();
  return {
    es(clave: string): boolean {
      return (hasta.get(clave) ?? 0) > ahora();
    },
    apuntar(clave: string): void {
      for (const [k, t] of hasta) if (t <= ahora()) hasta.delete(k);
      hasta.set(clave, ahora() + duraMs);
    },
    olvidar(clave: string): void {
      hasta.delete(clave);
    },
  };
}
