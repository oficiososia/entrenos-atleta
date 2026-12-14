import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { encendidoEnLaBase, puertaAbierta, rutaDeMuestraAbierta, secretoDePrepararCarrera } from "@/lib/preparacion-carrera/interruptor";
import { contarVisita, visitaQueCuenta } from "@/lib/preparacion-carrera/visitas";
import { updateSession } from "@/lib/supabase/middleware";
import {
  CABECERA_NONCE,
  modoCspScripts,
  nombreDeLaCabeceraCsp,
  nonceNuevo,
  politicaDeScripts,
} from "@/lib/seguridad/csp-scripts";

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // «Preparar carrera» APAGADA (sin secreto, o el formulario de un entrenador
  // con su interruptor de la base apagado): un 404 de verdad, sin pintar nada ni
  // decir que existe (dentro de la página, `notFound()` sale como 200 con
  // cacheComponents). La regla, en `interruptor.ts`.
  // Las rutas de MUESTRA, con la muestra apagada (producción): también un 404 de verdad (NX-02).
  const ruta = request.nextUrl.pathname;
  const secreto = secretoDePrepararCarrera();
  if (!rutaDeMuestraAbierta(ruta) || !(await puertaAbierta(ruta, secreto, (entrenador, s) => encendidoEnLaBase(entrenador, s)))) {
    return new NextResponse("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  // (58) La guía o el formulario abiertos con `?o=ig|wa|dm`: +1 en segundo plano, solo totales (`visitas.ts`).
  const visita = secreto ? visitaQueCuenta(request.method, request.nextUrl, request.headers.get("user-agent")) : null;
  if (visita && secreto) event.waitUntil(contarVisita(visita, secreto));
  // CSP de scripts con nonce (lib/seguridad/csp-scripts.ts): en la PETICIÓN para
  // que Next ponga el nonce a sus scripts, y en la respuesta para el navegador.
  // Apagada salvo `CSP_SCRIPTS=report-only|estricta` (ver la cabecera de ese módulo).
  const modo = modoCspScripts();
  if (modo === "apagada") return await updateSession(request);
  const nonce = nonceNuevo();
  const cabecera = nombreDeLaCabeceraCsp(modo);
  const politica = politicaDeScripts(nonce, { dev: process.env.NODE_ENV === "development" });
  const respuesta = await updateSession(request, { [CABECERA_NONCE]: nonce, [cabecera]: politica });
  respuesta.headers.set(cabecera, politica);
  return respuesta;
}

export const config = {
  // Excluye assets estáticos del PWA y del service worker para que el
  // middleware (que hace una llamada a Supabase Auth en cada request) no
  // se ejecute para favicons, manifest, sw, etc. Esto reduce el coste de
  // peticiones secundarias y la latencia perceptible.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|icon\\.svg|icon-maskable\\.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|map)$).*)",
    // La puerta de «Preparar carrera» y de la muestra, TAMBIÉN con extensión («/preparar/x/y.png»):
    // sin esto, la exclusión de arriba la saltaba y la página daba un 404 blando con 200 (NX-01).
    "/preparar/:path*",
    "/api/preparar/:path*",
    "/formulario-de-muestra/:path*",
    "/enlace-de-muestra/:path*",
  ],
};
