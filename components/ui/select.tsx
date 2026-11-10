import type { ComponentPropsWithRef } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

import { inputClassName } from "./input";

/**
 * El desplegable de la app: el mismo «Campo» del handoff que `<Input>` (alto
 * 48, radio de control 10, borde 1 px, 16 px) con un chevron propio. Sin `appearance-none`
 * el navegador pinta el suyo —en Chrome un relleno gris con un triángulo
 * negro— y el `<select>` dejaba de parecer de la misma familia que el campo
 * de texto de al lado. El chevron no recibe clics: el `<select>` ocupa toda la
 * caja y se abre igual que siempre (en el móvil, la ruleta nativa).
 */
export function Select({ className, children, ...rest }: ComponentPropsWithRef<"select">) {
  return (
    <span className="relative block w-full">
      <select className={cn(inputClassName, "cursor-pointer appearance-none pr-10", className)} {...rest}>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-[color:var(--color-fg-subtle)]"
      />
    </span>
  );
}
