
import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import Sidebar from "@/components/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      <Sidebar role={user.role} />

      <div className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Sistema de Órdenes de Compra
              </h2>
              <p className="text-sm text-slate-500">
                DASA · Panel de gestión
              </p>
            </div>

            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">
                {user.name}
              </p>
              <p className="text-xs text-slate-500">
                {user.role === "INTERNAL"
                  ? "Administrador"
                  : "Usuario externo"}
              </p>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8">{children}</div>
      </div>
    </div>
  );
}
