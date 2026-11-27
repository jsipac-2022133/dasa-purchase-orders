
import Link from "next/link";
import { requireInternalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ApprovalActions from "@/components/approvals/approval-actions";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const user = await requireInternalUser();

  const approvals = await prisma.approval.findMany({
    where: {
      approverId: user.id,
      decision: "PENDING",
      order: {
        status: "PENDING_APPROVAL",
      },
    },
    include: {
      order: {
        include: {
          supplier: {
            select: { name: true },
          },
          creator: {
            select: { name: true },
          },
        },
      },
    },
    orderBy: {
      assignedAt: "asc",
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Aprobaciones pendientes
        </h1>
        <p className="mt-2 text-slate-600">
          Órdenes asignadas para tu revisión.
        </p>
      </div>

      {approvals.length === 0 ? (
        <div className="rounded-xl border bg-white p-8 text-center text-slate-600">
          No tienes aprobaciones pendientes.
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.map((approval) => (
            <div
              key={approval.id}
              className="rounded-xl border bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap justify-between gap-4">
                <div className="space-y-2">
                  <Link
                    href={`/dashboard/orders/${approval.order.id}`}
                    className="font-semibold text-blue-900 hover:underline"
                  >
                    {approval.order.orderNumber}
                  </Link>

                  <p className="text-sm text-slate-600">
                    Proveedor: {approval.order.supplier.name}
                  </p>

                  <p className="text-sm text-slate-600">
                    Solicitante: {approval.order.creator.name}
                  </p>

                  <p className="text-sm text-slate-600">
                    Nivel de aprobación: {approval.level}
                  </p>

                  <p className="text-lg font-bold text-slate-900">
                    {new Intl.NumberFormat("es-GT", {
                      style: "currency",
                      currency: approval.order.currency,
                    }).format(Number(approval.order.total))}
                  </p>
                </div>

                <ApprovalActions orderId={approval.order.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
