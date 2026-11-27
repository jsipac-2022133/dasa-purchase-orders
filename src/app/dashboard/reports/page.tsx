
import Link from "next/link";

import { requireInternalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import ApprovalTimeReport from "@/components/reports/approval-time-report";
import DownloadReports from "@/components/reports/download-reports";
import ReportFilters from "@/components/reports/report-filters";
import { parseReportFilters, getDateRange } from "@/lib/reports/filters";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  DRAFT: "Borrador",
  PENDING_APPROVAL: "Pendiente de aprobación",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  CLOSED: "Cerrada",
  CANCELLED: "Cancelada",
};

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("es-GT", {
    style: "currency",
    currency,
  }).format(value);
}

function formatDate(date: Date | null) {
  if (!date) return "Sin fecha";

  return new Intl.DateTimeFormat("es-GT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Guatemala",
  }).format(date);
}

type SearchParams = Record<string, string | string[] | undefined>;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireInternalUser();

  const parsed = parseReportFilters(await searchParams);
  const filters = parsed.success ? parsed.data : undefined;
  const range: { gte?: Date; lte?: Date } = filters
    ? getDateRange(filters)
    : {};

  const [creators, departments, approvers, suppliers] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "INTERNAL" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const orders = await prisma.purchaseOrder.findMany({
    include: {
      creator: {
        select: {
          name: true,
        },
      },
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
        include: {
          approver: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const inPeriod = (d: Date) =>
    (!range.gte || d >= range.gte) && (!range.lte || d <= range.lte);
  const byStatusOrders = orders.filter(o => inPeriod(o.createdAt) &&
    (!filters?.creator || o.creatorId === filters.creator) &&
    (!filters?.department || o.departmentId === filters.department));
  const rejectedOrders = orders.filter(o =>
    (!filters?.creator || o.creatorId === filters.creator));
  const spendingOrders = orders.filter(o => inPeriod(o.createdAt));

  // REPORTE 1: ORDENES POR ESTADO Y MONEDA

  const byStatus = Object.entries(statusLabels).flatMap(
    ([status, label]) => {
      const matching = byStatusOrders.filter(
        (order) => order.status === status
      );

      const currencies = [
        ...new Set(
          matching.map((order) => order.currency)
        ),
      ];

      if (currencies.length === 0) {
        return [
          {
            key: `${status}-none`,
            label,
            currency: "-",
            count: 0,
            total: 0,
          },
        ];
      }

      return currencies.map((currency) => {
        const filtered = matching.filter(
          (order) => order.currency === currency
        );

        return {
          key: `${status}-${currency}`,
          label,
          currency,
          count: filtered.length,
          total: filtered.reduce(
            (sum, order) =>
              sum + Number(order.total),
            0
          ),
        };
      });
    }
  );

  // REPORTE 2: ORDENES RECHAZADAS

  const rejected = rejectedOrders.flatMap((order) =>
    order.approvals
      .filter(
        (approval) =>
          approval.decision === "REJECTED" &&
          (!filters?.approver || approval.approverId === filters.approver) &&
          (approval.decidedAt ? inPeriod(approval.decidedAt) : false)
      )
      .map((approval) => ({
        id: approval.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        approver: approval.approver.name,
        reason:
          approval.reason ??
          "Sin motivo registrado",
        date: approval.decidedAt,
      }))
  );

  // REPORTE 4: APROBACIONES VENCIDAS

  const now = new Date();

  const pendingOverdue = orders
    .filter(
      (order) =>
        order.status === "PENDING_APPROVAL"
    )
    .flatMap((order) =>
      order.approvals
        .filter(
          (approval) =>
            approval.decision === "PENDING" &&
            (!filters?.approver || approval.approverId === filters.approver) &&
            approval.dueAt !== null &&
            approval.dueAt < now
        )
        .map((approval) => ({
          id: approval.id,
          orderId: order.id,
          orderNumber: order.orderNumber,
          approver: approval.approver.name,
          dueAt: approval.dueAt,
          daysOverdue: approval.dueAt
            ? Math.floor(
                (now.getTime() -
                  approval.dueAt.getTime()) /
                  86400000
              )
            : 0,
        }))
    );

  // REPORTE 5: GASTO POR DEPARTAMENTO
  // Incluye ordenes aprobadas y cerradas.

  const approvedOrClosed = spendingOrders.filter(
    (order) =>
      order.status === "APPROVED" ||
      order.status === "CLOSED"
  );

  const departmentTotals = new Map<
    string,
    {
      id: string;
      name: string;
      currency: string;
      count: number;
      total: number;
    }
  >();

  for (const order of approvedOrClosed.filter(o => !filters?.department || o.departmentId === filters.department)) {
    const key =
      `${order.departmentId}:${order.currency}`;

    const current = departmentTotals.get(key) ?? {
      id: key,
      name: order.department.name,
      currency: order.currency,
      count: 0,
      total: 0,
    };

    current.count += 1;
    current.total += Number(order.total);

    departmentTotals.set(key, current);
  }

  const spendingByDepartment = Array.from(
    departmentTotals.values()
  ).sort((a, b) => b.total - a.total);

  // REPORTE 6: GASTO POR PROVEEDOR
  // Incluye solamente ordenes cerradas.

  const closedOrders = spendingOrders.filter(
    (order) => order.status === "CLOSED"
  );

  const supplierTotals = new Map<
    string,
    {
      id: string;
      name: string;
      currency: string;
      count: number;
      total: number;
    }
  >();

  for (const order of closedOrders.filter(o => !filters?.supplier || o.supplierId === filters.supplier)) {
    const key =
      `${order.supplierId}:${order.currency}`;

    const current = supplierTotals.get(key) ?? {
      id: key,
      name: order.supplier.name,
      currency: order.currency,
      count: 0,
      total: 0,
    };

    current.count += 1;
    current.total += Number(order.total);

    supplierTotals.set(key, current);
  }

  const spendingBySupplier = Array.from(
    supplierTotals.values()
  ).sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-8">
      {/* ENCABEZADO */}

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Reportes de órdenes de compra
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Información administrativa del proceso
          de compras.
        </p>

        <p className="mt-1 text-xs text-slate-500">
          Los importes se muestran por moneda,
          sin conversión entre GTQ y USD.
        </p>
      </div>

      <ReportFilters creators={creators} departments={departments}
        approvers={approvers} suppliers={suppliers} />
      {!parsed.success && <p role="alert" className="text-red-700">Filtros inválidos. Corrige las fechas o identificadores.</p>}

      {/* EXPORTACION PDF */}

      <DownloadReports
        types={[
          "status",
          "rejected",
          "times",
          "overdue",
          "departments",
          "suppliers",
        ]}
      />

      {/* REPORTE 1 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          1. Órdenes por estado
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">
                  Estado
                </th>
                <th className="px-4 py-3">
                  Moneda
                </th>
                <th className="px-4 py-3 text-right">
                  Cantidad
                </th>
                <th className="px-4 py-3 text-right">
                  Importe total
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {byStatus.map((item) => (
                <tr key={item.key}>
                  <td className="px-4 py-3">
                    {item.label}
                  </td>

                  <td className="px-4 py-3">
                    {item.currency}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {item.count}
                  </td>

                  <td className="px-4 py-3 text-right font-medium">
                    {item.currency === "-"
                      ? "-"
                      : formatMoney(
                          item.total,
                          item.currency
                        )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* REPORTE 2 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          2. Órdenes rechazadas
        </h2>

        {rejected.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay rechazos registrados.
          </p>
        ) : (
          <div className="space-y-3">
            {rejected.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 p-4 text-sm"
              >
                <Link
                  href={`/dashboard/orders/${item.orderId}`}
                  className="font-semibold text-blue-900 hover:underline"
                >
                  {item.orderNumber}
                </Link>

                <p className="mt-2 text-slate-600">
                  Aprobador: {item.approver}
                </p>

                <p className="text-slate-600">
                  Motivo: {item.reason}
                </p>

                <p className="text-slate-500">
                  Fecha: {formatDate(item.date)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* REPORTE 3 */}

      <ApprovalTimeReport from={filters?.from} to={filters?.to} approverId={filters?.approver} />

      {/* REPORTE 4 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          4. Aprobaciones pendientes vencidas
        </h2>

        {pendingOverdue.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay aprobaciones vencidas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">
                    Orden
                  </th>

                  <th className="px-4 py-3">
                    Aprobador
                  </th>

                  <th className="px-4 py-3">
                    Vencimiento
                  </th>

                  <th className="px-4 py-3 text-right">
                    Días vencidos
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {pendingOverdue.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/orders/${item.orderId}`}
                        className="font-medium text-blue-900 hover:underline"
                      >
                        {item.orderNumber}
                      </Link>
                    </td>

                    <td className="px-4 py-3">
                      {item.approver}
                    </td>

                    <td className="px-4 py-3">
                      {formatDate(item.dueAt)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {item.daysOverdue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* REPORTE 5 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          5. Gasto por departamento
        </h2>

        {spendingByDepartment.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay órdenes aprobadas o cerradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">
                    Departamento
                  </th>

                  <th className="px-4 py-3">
                    Moneda
                  </th>

                  <th className="px-4 py-3 text-right">
                    Órdenes
                  </th>

                  <th className="px-4 py-3 text-right">
                    Importe
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {spendingByDepartment.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      {item.name}
                    </td>

                    <td className="px-4 py-3">
                      {item.currency}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {item.count}
                    </td>

                    <td className="px-4 py-3 text-right font-medium">
                      {formatMoney(
                        item.total,
                        item.currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* REPORTE 6 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          6. Gasto por proveedor
        </h2>

        {spendingBySupplier.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay órdenes cerradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">
                    Proveedor
                  </th>

                  <th className="px-4 py-3">
                    Moneda
                  </th>

                  <th className="px-4 py-3 text-right">
                    Órdenes
                  </th>

                  <th className="px-4 py-3 text-right">
                    Importe
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {spendingBySupplier.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      {item.name}
                    </td>

                    <td className="px-4 py-3">
                      {item.currency}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {item.count}
                    </td>

                    <td className="px-4 py-3 text-right font-medium">
                      {formatMoney(
                        item.total,
                        item.currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* REPORTE 7 */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          7. Historial propio de órdenes
        </h2>

        <p className="text-sm text-slate-600">
          Los usuarios externos pueden consultar
          el historial de sus órdenes, estados
          y decisiones desde el módulo Mis reportes.
        </p>

        <Link
          href="/dashboard/orders"
          className="mt-3 inline-block text-sm font-medium text-blue-900 hover:underline"
        >
          Consultar órdenes de compra
        </Link>
      </section>
    </div>
  );
}
