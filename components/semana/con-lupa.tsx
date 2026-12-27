"use client";

import type { ReactNode } from "react";

import { useBarrasConLupa } from "@/components/ui/usar-lupa";

/** La caja de los siete días, con la lupa común: el día bajo el dedo se abre. Lo de dentro sigue siendo de servidor. */
export function ConLupa({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div ref={useBarrasConLupa()} className={className} aria-hidden>
      {children}
    </div>
  );
}
