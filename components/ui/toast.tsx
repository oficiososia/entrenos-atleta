"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Toast del shell — SOLO el estado. Lo PINTA el `AppShell`, que es quien lo
 * puede anclar justo encima de la barra de pestañas (ver `app-shell.tsx`).
 *
 * Vive en su propio fichero, y sin importar ninguna hoja de estilo, por una
 * razón medida: cualquier pantalla que llame a `useToast()` arrastra este
 * módulo, y si el gancho viviera en `app-shell.tsx` arrastraría también
 * `shell.module.css`. Turbopack junta en un mismo trozo de CSS todo lo que
 * cuelga del mismo grafo de cliente, así que eso soldaba el CSS de «Hoy» al
 * del shell —que va en el layout y por tanto en TODAS las rutas—: 20.601 B de
 * CSS bloqueante en las ocho pantallas, de los que 133 de 151 reglas eran de
 * «Hoy». Separado, el shell baja solo a 3.876 B.
 *
 * NO usa `sonner` a propósito: el Toaster de sonner se ancla al viewport
 * (`position: fixed`), así que dentro del marco de 402 px de un banco de
 * pruebas el aviso se escaparía a la esquina de la ventana.
 */

export interface ToastApi {
  message: string | null;
  show: (message: string) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

/**
 * Va por FUERA del shell (`<ToastProvider><AppShell/></ToastProvider>`) para
 * que cualquier pantalla apilada pueda avisar sin volver a montarlo.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((msg: string) => {
    setMessage(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 2200);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const api = useMemo(() => ({ message, show }), [message, show]);

  return <ToastContext.Provider value={api}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast() fuera de <ToastProvider>");
  return ctx;
}
