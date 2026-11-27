
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();

  const where =
    user.role === "INTERNAL"
      ? {}
      : { creatorId: user.id };

  const [total, pending, approved, rejected] =
    await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.count({
        where: { ...where, status: "PENDING_APPROVAL" },
      }),
      prisma.purchaseOrder.count({
        where: { ...where, status: "APPROVED" },
      }),
      prisma.purchaseOrder.count({
        where: { ...where, status: "REJECTED" },
      }),
    ]);

  const stats = [
    { label: "Total de órdenes", value: total },
    { label: "Pendientes", value: pending },
    { label: "Aprobadas", value: approved },
    { label: "Rechazadas", value: rejected },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Panel principal
          </h1>
          <p className="mt-2 text-slate-600">
            Resumen de órdenes de compra
          </p>
        </div>

        <Link
          href="/dashboard/orders/new"
          className="rounded-lg bg-blue-900 px-5 py-3 text-sm font-medium text-white hover:bg-blue-800"
        >
          + Nueva orden
        </Link>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {stat.label}
            </p>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Gestión de órdenes
        </h2>
        <p className="mt-2 text-slate-600">
          {user.role === "INTERNAL"
            ? "Puedes consultar las órdenes y gestionar los procesos administrativos."
            : "Puedes consultar y gestionar únicamente tus propias órdenes."}
        </p>
      </div>
    </div>
  );
}
