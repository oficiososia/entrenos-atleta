import Link from "next/link";
import { logoutAction } from "../(auth)/actions";

export default function NotLinkedPage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-neutral-50 px-6 py-12 text-neutral-900">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-sm">
        <h1 className="mb-3 text-xl font-semibold">Cuenta sin vincular</h1>
        <p className="mb-4 text-sm text-neutral-700">
          Tu cuenta existe pero todavía no está vinculada a ningún atleta. Pide a
          tu entrenador que te dé de alta con este mismo email y vuelve a
          intentarlo.
        </p>
        <div className="flex gap-2">
          <Link
            href="/"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100"
          >
            Reintentar
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white"
            >
              Salir
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
