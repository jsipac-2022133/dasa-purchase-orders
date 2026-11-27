
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import DeleteOrderButton from "@/components/orders/delete-order-button";
import SubmitOrderButton from "@/components/orders/submit-order-button";
import LifecycleButtons from "@/components/orders/lifecycle-buttons";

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
  CANCELLED: "bg-gray-200 text-gray-700",
};

const decisionLabels: Record<string, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const isInternal = user.role === "INTERNAL";

  const order = await prisma.purchaseOrder.findFirst({
    where: {
      id,
      ...(isInternal
        ? {}
        : { creatorId: user.id }),
    },
    include: {
      supplier: true,
      department: true,
      creator: {
        select: {
          name: true,
          email: true,
        },
      },
      items: true,
      approvals: {
        include: {
          approver: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          level: "asc",
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const isDraft = order.status === "DRAFT";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* NAVEGACIÓN */}

      <div>
        <Link
          href="/dashboard/orders"
          className="text-sm font-medium text-blue-800 hover:underline"
        >
          ← Volver a órdenes
        </Link>
      </div>

      {/* ENCABEZADO */}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Detalle de orden
          </h1>

          <p className="mt-2 break-all text-sm text-slate-600">
            {order.orderNumber}
          </p>
        </div>

        <span
          className={`rounded-full px-4 py-2 text-sm font-semibold ${
            statusColors[order.status] ??
            "bg-slate-100 text-slate-700"
          }`}
        >
          {statusLabels[order.status] ?? order.status}
        </span>
      </div>

      {/* ACCIONES DEL BORRADOR */}

      {isDraft && (
        <div className="flex flex-wrap items-start gap-3">
          <Link
            href={`/dashboard/orders/${order.id}/edit`}
            className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            Editar orden
          </Link>

          <DeleteOrderButton orderId={order.id} />

          <SubmitOrderButton orderId={order.id} />
        </div>
      )}

      {/* CERRAR O CANCELAR */}

      <LifecycleButtons
        orderId={order.id}
        status={order.status}
        isInternal={isInternal}
      />

      {/* INFORMACIÓN GENERAL */}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">
            Información general
          </h2>

          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-slate-500">
                Proveedor
              </dt>

              <dd className="font-medium text-slate-900">
                {order.supplier.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                Departamento
              </dt>

              <dd className="font-medium text-slate-900">
                {order.department.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                Creador
              </dt>

              <dd className="font-medium text-slate-900">
                {order.creator.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                Correo del creador
              </dt>

              <dd className="font-medium text-slate-900">
                {order.creator.email}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                Descripción
              </dt>

              <dd className="text-slate-900">
                {order.description || "Sin descripción"}
              </dd>
            </div>
          </dl>
        </div>

        {/* RESUMEN FINANCIERO */}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">
            Resumen financiero
          </h2>

          <p className="text-sm text-slate-500">
            Importe total
          </p>

          <p className="mt-2 text-3xl font-bold text-blue-900">
            {formatMoney(
              Number(order.total),
              order.currency
            )}
          </p>

          <div className="mt-6 space-y-4 text-sm">
            <div>
              <p className="text-slate-500">
                Moneda
              </p>

              <p className="font-medium text-slate-900">
                {order.currency}
              </p>
            </div>

            <div>
              <p className="text-slate-500">
                Fecha de creación
              </p>

              <p className="font-medium text-slate-900">
                {formatDate(order.createdAt)}
              </p>
            </div>

            {order.submittedAt && (
              <div>
                <p className="text-slate-500">
                  Fecha de envío
                </p>

                <p className="font-medium text-slate-900">
                  {formatDate(order.submittedAt)}
                </p>
              </div>
            )}

            {order.approvedAt && (
              <div>
                <p className="text-slate-500">
                  Fecha de aprobación
                </p>

                <p className="font-medium text-slate-900">
                  {formatDate(order.approvedAt)}
                </p>
              </div>
            )}

            {order.rejectedAt && (
              <div>
                <p className="text-slate-500">
                  Fecha de rechazo
                </p>

                <p className="font-medium text-slate-900">
                  {formatDate(order.rejectedAt)}
                </p>
              </div>
            )}

            {order.closedAt && (
              <div>
                <p className="text-slate-500">
                  Fecha de cierre
                </p>

                <p className="font-medium text-slate-900">
                  {formatDate(order.closedAt)}
                </p>
              </div>
            )}

            {order.cancelledAt && (
              <div>
                <p className="text-slate-500">
                  Fecha de cancelación
                </p>

                <p className="font-medium text-slate-900">
                  {formatDate(order.cancelledAt)}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PRODUCTOS Y SERVICIOS */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Productos y servicios
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-6 py-4">
                  Descripción
                </th>

                <th className="px-6 py-4 text-right">
                  Cantidad
                </th>

                <th className="px-6 py-4 text-right">
                  Precio unitario
                </th>

                <th className="px-6 py-4 text-right">
                  Subtotal
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 text-slate-900">
                    {item.description}
                  </td>

                  <td className="px-6 py-4 text-right">
                    {Number(item.quantity)}
                  </td>

                  <td className="px-6 py-4 text-right">
                    {formatMoney(
                      Number(item.unitPrice),
                      order.currency
                    )}
                  </td>

                  <td className="px-6 py-4 text-right font-medium">
                    {formatMoney(
                      Number(item.subtotal),
                      order.currency
                    )}
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot className="bg-slate-50">
              <tr>
                <td
                  colSpan={3}
                  className="px-6 py-4 text-right font-semibold text-slate-900"
                >
                  Total
                </td>

                <td className="px-6 py-4 text-right font-bold text-blue-900">
                  {formatMoney(
                    Number(order.total),
                    order.currency
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* HISTORIAL DE APROBACIONES */}

      {order.approvals.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Historial de aprobaciones
          </h2>

          <div className="space-y-3">
            {order.approvals.map((approval) => (
              <div
                key={approval.id}
                className="rounded-lg border border-slate-200 p-4 text-sm"
              >
                <p className="font-semibold text-slate-900">
                  Nivel {approval.level} —{" "}
                  {approval.approver.name}
                </p>

                <p className="mt-2 text-slate-600">
                  Decisión:{" "}
                  {decisionLabels[approval.decision] ??
                    approval.decision}
                </p>

                <p className="mt-1 text-slate-500">
                  Asignada:{" "}
                  {formatDate(approval.assignedAt)}
                </p>

                <p className="mt-1 text-slate-500">
                  Decisión realizada:{" "}
                  {approval.decidedAt
                    ? formatDate(approval.decidedAt)
                    : "Pendiente"}
                </p>

                {approval.reason && (
                  <p className="mt-2 text-red-700">
                    Motivo: {approval.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
