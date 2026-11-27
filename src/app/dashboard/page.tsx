
import { requireUser } from "@/lib/auth";
import LogoutButton from "@/components/logout-button";

export default async function DashboardPage() {
  const user = await requireUser();

  const isInternal = user.role === "INTERNAL";

  return (
    <main className="min-h-screen bg-slate-100 p-8">
      <div className="mx-auto max-w-5xl rounded-xl bg-white p-8 shadow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Panel principal
            </h1>

            <p className="mt-4 text-slate-700">
              Bienvenido, {user.name}
            </p>

            <p className="mt-2 text-slate-600">
              Correo: {user.email}
            </p>
          </div>

          <LogoutButton />
        </div>

        <div className="mt-6">
          <span className="rounded-lg bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-900">
            {isInternal
              ? "Usuario interno - Administrador"
              : "Usuario externo"}
          </span>
        </div>

        <div className="mt-8 rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Gestión de órdenes de compra
          </h2>

          <p className="mt-2 text-slate-600">
            {isInternal
              ? "Tendrás acceso a todas las órdenes, aprobaciones y reportes administrativos."
              : "Podrás consultar y gestionar únicamente tus propias órdenes."}
          </p>
        </div>
      </div>
    </main>
  );
}
