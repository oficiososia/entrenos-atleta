import Link from "next/link";
import { UserX } from "lucide-react";

import { logoutAction } from "../(auth)/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotLinkedPage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-[color:var(--color-bg)] px-6 py-12 text-[color:var(--color-fg)]">
      <div className="w-full max-w-md">
        <EmptyState
          icon={<UserX className="size-6" aria-hidden />}
          title="Cuenta sin vincular"
          description="Tu cuenta existe pero todavía no está vinculada a ningún atleta. Pide a tu entrenador que te dé de alta con este mismo email y vuelve a intentarlo."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/"
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] bg-transparent px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
              >
                Reintentar
              </Link>
              <form action={logoutAction}>
                <Button type="submit" variant="brand" size="md" formAware>
                  Salir
                </Button>
              </form>
            </div>
          }
        />
      </div>
    </div>
  );
}
