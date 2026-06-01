"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-config";

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden h-screen w-56 shrink-0 flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] lg:flex lg:fixed lg:inset-y-0 lg:left-0">
      <div className="flex h-14 items-center gap-2 px-5 border-b border-[color:var(--color-border-subtle)]">
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-[color:var(--color-brand)] text-white text-xs font-bold">
          EA
        </span>
        <span className="text-sm font-semibold tracking-tight text-[color:var(--color-fg)]">
          Entrenos · Atleta
        </span>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 p-3">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)] font-medium"
                  : "text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)]",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  isActive && "text-[color:var(--color-brand)]",
                )}
                aria-hidden
              />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[color:var(--color-border-subtle)] p-3 text-[10px] text-[color:var(--color-fg-subtle)]">
        v0.1 · PWA
      </div>
    </aside>
  );
}
