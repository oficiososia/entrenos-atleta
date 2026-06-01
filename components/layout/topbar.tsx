"use client";

import { LogOut, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/(auth)/actions";

interface TopbarProps {
  fullName: string;
  email: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

export function Topbar({ fullName, email }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 px-4 backdrop-blur lg:px-6">
      {/* Brand mobile (visible solo en mobile, en desktop está en sidebar) */}
      <div className="flex items-center gap-2 lg:invisible">
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-[color:var(--color-brand)] text-white text-xs font-bold">
          EA
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden flex-col items-end sm:flex">
          <span className="text-xs font-medium text-[color:var(--color-fg)]">
            {fullName}
          </span>
          <span className="text-[10px] text-[color:var(--color-fg-subtle)]">
            {email}
          </span>
        </div>
        <div
          className="flex size-8 items-center justify-center rounded-full bg-[color:var(--color-surface-2)] text-xs font-semibold text-[color:var(--color-fg)] ring-1 ring-[color:var(--color-border)]"
          aria-hidden
        >
          {fullName ? initials(fullName) : <User className="size-4" />}
        </div>
        <form action={logoutAction}>
          <Button
            variant="ghost"
            size="icon"
            type="submit"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut className="size-4" />
          </Button>
        </form>
      </div>
    </header>
  );
}
