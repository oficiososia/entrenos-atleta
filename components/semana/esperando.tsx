"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** La flecha se apaga un poco mientras llega la otra semana (la que se ve sigue ahí). */
export function Esperando({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span data-esperando={pending || undefined}>{children}</span>;
}
