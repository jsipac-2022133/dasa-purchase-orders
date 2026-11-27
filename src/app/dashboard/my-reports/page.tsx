
import Link from "next/link";
import { redirect } from "next/navigation";
import DownloadReports from "@/components/reports/download-reports";
import ReportFilters from "@/components/reports/report-filters";
import { parseReportFilters, getDateRange } from "@/lib/reports/filters";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  DRAFT: "Borrador",
  PENDING_APPROVAL: "Pendiente de aprobación",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  CLOSED: "Cerrada",
  CANCELLED: "Cancelada",
};

const statusColors: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  PENDING_APPROVAL: "bg-yellow-100 text-yellow-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  CLOSED: "bg-blue-100 text-blue-800",
  CANCELLED: "bg-gray-100 text-gray-700",
};

const decisionLabels: Record<string, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
};

function formatDate(date: Date | null) {
  if (!date) return "Sin fecha";

  return new Intl.DateTimeFormat("es-GT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Guatemala",
  }).format(date);
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("es-GT", {
    style: "currency",
    currency,
  }).format(value);
}

export default async function MyReportsPage({searchParams}: {
  searchParams: Promise<Record<string,string|string[]|undefined>>;
}) {
  const user = await requireUser();

  if (user.role !== "EXTERNAL") {
    redirect("/dashboard/reports");
  }

  const parsed = parseReportFilters(await searchParams);
  const filters = parsed.success ? parsed.data : null;
  const range = filters ? getDateRange(filters) : {};
  const orders = await prisma.purchaseOrder.findMany({
    where: {
      creatorId: user.id,
      ...(filters?.status ? {status: filters.status} : {}),
      ...(range.gte || range.lte ? {createdAt:range} : {}),
    },
    include: {
      supplier: {
        select: {
          name: true,
        },
      },
      department: {
        select: {
          name: true,
        },
      },
      approvals: {
        select: {
          id: true,
          level: true,
          decision: true,
          reason: true,
          assignedAt: true,
          decidedAt: true,
        },
        orderBy: {
          level: "asc",
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const stats = [
    {
      label: "Total de órdenes",
      value: orders.length,
    },
    {
      label: "Pendientes",
      value: orders.filter(
        (order) => order.status === "PENDING_APPROVAL"
      ).length,
    },
    {
      label: "Aprobadas",
      value: orders.filter(
        (order) => order.status === "APPROVED"
      ).length,
    },
    {
      label: "Rechazadas",
      value: orders.filter(
        (order) => order.status === "REJECTED"
      ).length,
    },
  ];

  const approvalHistory = orders.flatMap((order) =>
    order.approvals.map((approval) => ({
      order,
      approval,
    }))
  );

  return (
    <div className="space-y-8">
      {/* ENCABEZADO */}

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Mis reportes
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Consulta el historial de tus órdenes de compra,
          sus estados y decisiones de aprobación.
        </p>
      </div>

      <ReportFilters showStatus />
      {!parsed.success && <p role="alert" className="text-red-700">Filtros inválidos.</p>}
      {/* EXPORTACIÓN PDF */}

      <DownloadReports types={["status", "history"]} />

      {/* ESTADÍSTICAS */}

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

      <section className="rounded-xl border bg-white p-6">
        <h2 className="font-semibold mb-3">Órdenes por estado (propias)</h2>
        {Object.entries(statusLabels).map(([key,label]) => (
          <p key={key} className="text-sm py-1">{label}: {orders.filter(o=>o.status===key).length}</p>
        ))}
      </section>
      {/* HISTORIAL DE ÓRDENES */}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Historial de órdenes
          </h2>
        </div>

        {orders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-slate-600">
              Todavía no tienes órdenes registradas.
            </p>

            <Link
              href="/dashboard/orders/new"
              className="mt-4 inline-block rounded-lg bg-blue-900 px-5 py-3 text-sm font-medium text-white hover:bg-blue-800"
            >
              Crear orden
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-4">Orden</th>
                  <th className="px-5 py-4">Proveedor</th>
                  <th className="px-5 py-4">Departamento</th>
                  <th className="px-5 py-4">Estado</th>
                  <th className="px-5 py-4">Importe</th>
                  <th className="px-5 py-4">Fecha</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/orders/${order.id}`}
                        className="font-medium text-blue-900 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>

                    <td className="px-5 py-4">
                      {order.supplier.name}
                    </td>

                    <td className="px-5 py-4">
                      {order.department.name}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${
                          statusColors[order.status] ??
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {statusLabels[order.status] ??
                          order.status}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-semibold">
                      {formatMoney(
                        Number(order.total),
                        order.currency
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* HISTORIAL DE APROBACIONES */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-lg font-semibold text-slate-900">
          Historial de aprobaciones
        </h2>

        {approvalHistory.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay aprobaciones registradas para tus órdenes.
          </p>
        ) : (
          <div className="space-y-4">
            {approvalHistory.map(({ order, approval }) => (
              <div
                key={approval.id}
                className="rounded-lg border border-slate-200 p-4"
              >
                <Link
                  href={`/dashboard/orders/${order.id}`}
                  className="font-semibold text-blue-900 hover:underline"
                >
                  {order.orderNumber}
                </Link>

                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p>
                    Nivel de aprobación: {approval.level}
                  </p>

                  <p>
                    Decisión:{" "}
                    {decisionLabels[approval.decision] ??
                      approval.decision}
                  </p>

                  <p>
                    Fecha de asignación:{" "}
                    {formatDate(approval.assignedAt)}
                  </p>

                  <p>
                    Fecha de decisión:{" "}
                    {approval.decidedAt
                      ? formatDate(approval.decidedAt)
                      : "Pendiente"}
                  </p>

                  {approval.reason && (
                    <p className="text-red-700">
                      Motivo: {approval.reason}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
