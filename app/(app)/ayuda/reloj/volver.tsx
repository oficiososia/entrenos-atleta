"use client";

import { useRouter } from "next/navigation";

import s from "@/components/cuenta/ajustes.module.css";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/**
 * «‹ Volver» de la ayuda del reloj. Aquí SÍ es «atrás» y no un enlace fijo
 * (como «‹ Ajustes», `components/layout/volver-a-ajustes.tsx`): se llega desde
 * la hoja de una sesión, en «Hoy» o en el día, y la vuelta es a esa sesión.
 * La etiqueta no promete un sitio. Abierta sin historial (un enlace suelto),
 * a «Hoy». Misma forma que «‹ Ajustes», en el móvil: va en la barra de arriba
 * (`<CabeceraDeAjustes vuelta>`), en la tinta del acento y con diana de 44
 * (la clase `atras` del kit, la misma de `VolverAAjustes`).
 */
export function VolverALaSesion() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className={cn(s.atras, "pulsable cursor-pointer lg:hidden")}
    >
      <Icon name="atras" aria-hidden />
      Volver
    </button>
  );
}
