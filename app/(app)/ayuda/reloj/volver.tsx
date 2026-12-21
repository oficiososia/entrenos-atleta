"use client";

import { useRouter } from "next/navigation";

import { Icon } from "@/components/ui/icon";

/**
 * «‹ Volver» de la ayuda del reloj. Aquí SÍ es «atrás» y no un enlace fijo
 * (como «‹ Ajustes», `components/layout/volver-a-ajustes.tsx`): se llega desde
 * la hoja de una sesión, en «Hoy» o en el día, y la vuelta es a esa sesión.
 * La etiqueta no promete un sitio. Abierta sin historial (un enlace suelto),
 * a «Hoy». Misma forma que «‹ Ajustes», en el móvil.
 */
export function VolverALaSesion() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 cursor-pointer items-center gap-0.5 self-start rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable lg:hidden"
    >
      <Icon name="atras" className="size-5" aria-hidden />
      Volver
    </button>
  );
}
