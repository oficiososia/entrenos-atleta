import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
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
