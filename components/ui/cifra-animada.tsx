"use client";

/**
 * UNA CIFRA QUE CUENTA (fase 4B del movimiento): «184» sube de 0 a 184 en
 * 400 ms la primera vez que se ve, y de 184 a 190 cuando cambia. Nunca en un
 * render con el mismo valor.
 *
 * Lo usan la cifra clave (`cifra-clave.tsx`: CTL · ATL · TSB de Hoy, el
 * detalle de una actividad, el resumen de la semana), «Esta semana» de Hoy
 * (`components/hoy/panel-semana.tsx`), la leyenda de la PMC y el total del
 * tiempo en zonas. Recibe la cifra YA ESCRITA por el formateador de siempre
 * («184», «3:03», «12h 3min»: cada número cuenta y la letra se queda); los
 * pasos intermedios se escriben con su misma forma (`lib/ui/cifra-animada.ts`).
 *
 * Dos capas:
 *  · el texto FINAL, siempre en el DOM. Es lo que pinta el servidor, lo que
 *    lee el lector de pantalla y lo que da el ancho: mientras se cuenta solo
 *    se vuelve transparente, así que nada se mueve (sin CLS).
 *  · la capa que cuenta, `aria-hidden`, encima y en absoluto (sin cifras
 *    tabulares: ver `cifra-animada.module.css`). Vacía fuera del conteo.
 *
 * El conteo lo escribe un `requestAnimationFrame` directamente en la capa
 * (`textContent`), sin pasar por React. Con `prefers-reduced-motion` o si el
 * servidor ya la pintó a la vista, no cuenta (ver `observarEntrada`).
 *
 * LA CIFRA ESTÁ ESCRITA POR DEFECTO (25-dic-2026): mientras espera a asomar
 * enseña su valor, no «0» (antes se quedaba en «0» hasta que un
 * `IntersectionObserver` avisaba, y en un navegador que no pinta no avisa
 * nunca). El conteo solo empieza si el navegador está pintando, y un
 * temporizador lo cierra aunque los fotogramas dejen de llegar.
 */
import { useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import {
  DURACION_DEL_CONTEO_MS,
  mismaEstructura,
  suavizar,
  textoDelConteo,
  trocearTexto,
  valoresDe,
  type TrozoDeTexto,
} from "@/lib/ui/cifra-animada";

import { observarEntrada, useNacioHidratando } from "./entra-en-pantalla";
import styles from "./cifra-animada.module.css";

function reducirMovimiento(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * El conteo de una cifra, para el `<span>` raíz y su capa. Devuelve los dos
 * `ref`. `clave` dice QUÉ se mide: si cambia (de Tiempo a Distancia), se
 * cuenta desde cero y no desde la cifra anterior, que era otra cosa.
 */
export function useCifraAnimada(texto: string, clave?: string) {
  const raiz = useRef<HTMLSpanElement | null>(null);
  const capa = useRef<HTMLSpanElement | null>(null);
  const nacio = useNacioHidratando();
  /** Lo último que se pidió, para saber de dónde contar al cambiar. */
  const previo = useRef<{ texto: string; clave?: string } | null>(null);
  /** Los valores que la capa enseña AHORA (a mitad de un conteo, no el destino). */
  const enPantalla = useRef<number[] | null>(null);

  useLayoutEffect(() => {
    const r = raiz.current;
    const c = capa.current;
    const anterior = previo.current;
    previo.current = { texto, clave };
    const destino = trocearTexto(texto);
    const valores = valoresDe(destino);
    if (!r || !c || valores.length === 0) {
      enPantalla.current = null;
      return;
    }

    let marco = 0;
    let cierre: ReturnType<typeof setTimeout> | undefined;
    // Sin `data-contando` se ve el texto final: es el estado por defecto.
    const parar = () => {
      cancelAnimationFrame(marco);
      clearTimeout(cierre);
      r.removeAttribute("data-contando");
      c.textContent = "";
    };
    const contar = (desde: number[], hasta: TrozoDeTexto[], alAcabar?: () => void) => {
      const t0 = performance.now();
      const acabar = () => {
        parar();
        enPantalla.current = valores;
        alAcabar?.();
      };
      r.setAttribute("data-contando", "");
      const paso = (ahora: number) => {
        const t = Math.min(1, (ahora - t0) / DURACION_DEL_CONTEO_MS);
        c.textContent = textoDelConteo(desde, hasta, texto, t);
        const k = suavizar(t);
        enPantalla.current = desde.map((d, i) => d + (valores[i] - d) * k);
        if (t >= 1) acabar();
        else marco = requestAnimationFrame(paso);
      };
      c.textContent = textoDelConteo(desde, hasta, texto, 0);
      marco = requestAnimationFrame(paso);
      // Si los fotogramas dejan de llegar (la página deja de pintar), la cifra
      // no se queda a medias: un temporizador, que no depende de pintar, la cierra.
      cierre = setTimeout(acabar, DURACION_DEL_CONTEO_MS + 300);
    };
    const ceros = valores.map(() => 0);

    // Primera vez: cuenta desde cero al montarse a la vista o cuando asoma.
    // Mientras espera a asomar enseña su valor: no se esconde nada.
    if (anterior == null) {
      /** Espera a asomar o va a medio contar: su primera vez aún no ha acabado. */
      let pendiente = false;
      enPantalla.current = valores;
      const soltar = observarEntrada(r, {
        nacioHidratando: nacio.current,
        alEsperar: () => {
          pendiente = true;
        },
        alEntrar: () => {
          pendiente = true;
          contar(ceros, destino, () => {
            pendiente = false;
          });
        },
      });
      return () => {
        soltar();
        parar();
        // Si cambia o se desmonta ANTES de acabar su primera vez, la próxima
        // sigue siendo «la primera» (y en desarrollo, el doble montaje de
        // StrictMode no se come la entrada).
        if (pendiente) previo.current = null;
      };
    }

    // Cambio de valor: desde lo que se ve ahora (o desde cero si es otra
    // medida o se escribe distinto).
    if (anterior.texto === texto && anterior.clave === clave) return;
    if (reducirMovimiento()) {
      enPantalla.current = valores;
      return;
    }
    const sigue = anterior.clave === clave && mismaEstructura(trocearTexto(anterior.texto), destino);
    contar(sigue ? (enPantalla.current ?? valoresDe(trocearTexto(anterior.texto))) : ceros, destino);
    return parar;
  }, [texto, clave, nacio]);

  return { raiz, capa };
}

/** La cifra con su capa de conteo. `className` va a la raíz. */
export function CifraAnimada({ texto, clave, className }: { texto: string; clave?: string; className?: string }) {
  const { raiz, capa } = useCifraAnimada(texto, clave);
  return (
    <span ref={raiz} className={cn(styles.cifra, className)}>
      <span className={styles.final}>{texto}</span>
      <span ref={capa} className={styles.capa} aria-hidden="true" />
    </span>
  );
}
