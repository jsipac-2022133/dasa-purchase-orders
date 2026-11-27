
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DeleteOrderButton from "@/components/orders/delete-order-button";
import SubmitOrderButton from "@/components/orders/submit-order-button";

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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const order = await prisma.purchaseOrder.findFirst({
    where: {
      id,
      ...(user.role === "EXTERNAL"
        ? { creatorId: user.id }
        : {}),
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
            select: { name: true },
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link
          href="/dashboard/orders"
          className="text-sm font-medium text-blue-800 hover:underline"
        >
          ← Volver a órdenes
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Detalle de orden
          </h1>

          <p className="mt-2 break-all text-sm text-slate-600">
            {order.orderNumber}
          </p>
        </div>

        <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-900">
          {statusLabels[order.status]}
        </span>
      </div>


      {order.status === "DRAFT" && (
        <div className="flex flex-wrap items-center gap-3">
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


      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">
            Información general
          </h2>

          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-slate-500">Proveedor</dt>
              <dd className="font-medium text-slate-900">
                {order.supplier.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">Departamento</dt>
              <dd className="font-medium text-slate-900">
                {order.department.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">Creador</dt>
              <dd className="font-medium text-slate-900">
                {order.creator.name}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">Descripción</dt>
              <dd className="text-slate-900">
                {order.description || "Sin descripción"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">
            Resumen financiero
          </h2>

          <p className="text-sm text-slate-500">
            Importe total
          </p>

          <p className="mt-2 text-3xl font-bold text-blue-900">
            {formatMoney(Number(order.total), order.currency)}
          </p>

          <p className="mt-4 text-sm text-slate-500">
            Fecha de creación
          </p>

          <p className="font-medium text-slate-900">
            {new Intl.DateTimeFormat("es-GT", {
              dateStyle: "medium",
              timeZone: "America/Guatemala",
            }).format(order.createdAt)}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="border-b px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Productos y servicios
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-6 py-4">Descripción</th>
                <th className="px-6 py-4 text-right">Cantidad</th>
                <th className="px-6 py-4 text-right">Precio unitario</th>
                <th className="px-6 py-4 text-right">Subtotal</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4">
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
          </table>
        </div>
      </div>

      {order.approvals.length > 0 && (
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">
            Historial de aprobaciones
          </h2>

          <div className="space-y-3">
            {order.approvals.map((approval) => (
              <div
                key={approval.id}
                className="rounded-lg border p-4 text-sm"
              >
                <p className="font-medium">
                  Nivel {approval.level} - {approval.approver.name}
                </p>

                <p className="mt-1 text-slate-600">
                  Estado: {approval.decision}
                </p>

                {approval.reason && (
                  <p className="mt-1 text-slate-600">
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
