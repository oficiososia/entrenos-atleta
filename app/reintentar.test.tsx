// @vitest-environment jsdom
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ErrorInfo } from "next/dist/client/components/error-boundary";

import ErrorDeLaApp from "./(app)/error";
import ErrorGlobal from "./global-error";

/*
 * «REINTENTAR» TIENE QUE REINTENTAR (26-dic-2026, SAL-01). Next entrega a las
 * pantallas de error `{ error, reset, retry }` (`ErrorInfo`). Las dos pedían
 * `unstable_retry`, el nombre de la 16.2, que desde la 16.3 ya no llega: el
 * botón lanzaba «unstable_retry is not a function» y no pasaba nada. Aquí se
 * montan con las props REALES de Next (su tipo) y se pulsa el botón.
 */

vi.mock("next/navigation", async (importar) => ({
  ...(await importar<typeof import("next/navigation")>()),
  usePathname: () => "/calendario",
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// `global-error` va primero: React escucha los clics en la raíz, y si antes hubo
// otra dentro del mismo documento ya no los escucha en `document`.
describe.each([
  ["app/global-error.tsx", ErrorGlobal],
  ["app/(app)/error.tsx", ErrorDeLaApp],
])("«Reintentar» en %s", (ruta, componente) => {
  const Pantalla = componente as ComponentType<ErrorInfo>;
  let raiz: Root;

  beforeEach(() => {
    // El fallo se registra a propósito al montar.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => raiz.unmount());
    vi.restoreAllMocks();
  });

  it("llama a la función de reintento que entrega Next, una vez", () => {
    const retry = vi.fn();
    // `global-error` trae su propio `<html>`: se monta en el documento entero.
    const global = ruta === "app/global-error.tsx";
    act(() => {
      raiz = createRoot(global ? document : document.body.appendChild(document.createElement("div")));
      raiz.render(<Pantalla error={new Error("la base no contesta")} reset={vi.fn()} retry={retry} />);
    });

    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Reintentar");
    expect(boton).toBeDefined();
    act(() => boton!.click());

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
