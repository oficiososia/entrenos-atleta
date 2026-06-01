import { requireAthlete } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const athlete = await requireAthlete();
  const fullName = `${athlete.first_name} ${athlete.last_name}`.trim();
  const email = athlete.email ?? "";

  return (
    <div className="min-h-svh bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
      <Sidebar />
      <div className="lg:pl-56">
        <Topbar fullName={fullName} email={email} />
        <main className="pb-20 lg:pb-8">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
