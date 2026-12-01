import { NextResponse, type NextRequest } from "next/server";

import { encendidoEnLaBase, puertaAbierta, secretoDePrepararCarrera } from "@/lib/preparacion-carrera/interruptor";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  // «Preparar carrera» APAGADA (sin secreto, o el formulario de un entrenador
  // con su interruptor de la base apagado): un 404 de verdad, sin pintar nada ni
  // decir que existe (dentro de la página, `notFound()` sale como 200 con
  // cacheComponents). La regla, en `interruptor.ts`.
  if (!(await puertaAbierta(request.nextUrl.pathname, secretoDePrepararCarrera(), (entrenador, secreto) => encendidoEnLaBase(entrenador, secreto)))) {
    return new NextResponse("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  return await updateSession(request);
}

export const config = {
  // Excluye assets estáticos del PWA y del service worker para que el
  // middleware (que hace una llamada a Supabase Auth en cada request) no
  // se ejecute para favicons, manifest, sw, etc. Esto reduce el coste de
  // peticiones secundarias y la latencia perceptible.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|icon\\.svg|icon-maskable\\.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|map)$).*)",
  ],
};
