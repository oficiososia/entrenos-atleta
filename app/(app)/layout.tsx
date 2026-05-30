import Link from "next/link";

import { requireAthlete } from "@/lib/auth";
import { logoutAction } from "../(auth)/actions";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const athlete = await requireAthlete();
  const fullName = `${athlete.first_name} ${athlete.last_name}`.trim();

  return (
    <div className="flex min-h-svh flex-col bg-neutral-50 text-neutral-900">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight">
          Entrenos · Atleta
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/" className="text-neutral-700 hover:underline">
            Entrenos
          </Link>
          <Link href="/calendario" className="text-neutral-700 hover:underline">
            Calendario
          </Link>
          <Link href="/strava" className="text-neutral-700 hover:underline">
            Strava
          </Link>
          <span className="hidden sm:inline text-neutral-600">{fullName}</span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100"
            >
              Salir
            </button>
          </form>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
