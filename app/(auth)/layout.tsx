import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <div className="flex min-h-svh flex-col bg-neutral-50 text-neutral-900">
      <header className="flex items-center justify-between px-6 py-4">
        <span className="font-semibold tracking-tight">Entrenos · Atleta</span>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-8">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
