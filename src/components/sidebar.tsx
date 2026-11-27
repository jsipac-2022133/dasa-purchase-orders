
import Link from "next/link";
import type { UserRole } from "@prisma/client";
import LogoutButton from "@/components/logout-button";

type SidebarProps = {
  role: UserRole;
};

export default function Sidebar({ role }: SidebarProps) {
  const isInternal = role === "INTERNAL";

  return (
    <aside className="w-full bg-slate-900 p-6 text-white md:min-h-screen md:w-64">
      <div className="mb-10">
        <h1 className="text-2xl font-bold">DASA</h1>
        <p className="mt-1 text-xs text-slate-400">
          Gestión de Órdenes de Compra
        </p>
      </div>

      <nav aria-label="Navegación principal" className="space-y-2">
        <Link
          href="/dashboard"
          className="block rounded-lg px-4 py-3 hover:bg-slate-800"
        >
          Panel principal
        </Link>

        <Link
          href="/dashboard/orders"
          className="block rounded-lg px-4 py-3 hover:bg-slate-800"
        >
          Órdenes de compra
        </Link>

        {isInternal && (
          <>
            <Link
              href="/dashboard/approvals"
              className="block rounded-lg px-4 py-3 hover:bg-slate-800"
            >
              Aprobaciones
            </Link>

            <Link
              href="/dashboard/reports"
              className="block rounded-lg px-4 py-3 hover:bg-slate-800"
            >
              Reportes administrativos
            </Link>
          </>
        )}

        {!isInternal && (
          <Link
            href="/dashboard/my-reports"
            className="block rounded-lg px-4 py-3 hover:bg-slate-800"
          >
            Mis reportes
          </Link>
        )}
      </nav>

      <div className="mt-10 border-t border-slate-700 pt-6">
        <LogoutButton />
      </div>
    </aside>
  );
}
