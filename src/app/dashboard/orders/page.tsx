
import Link from "next/link";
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
    CANCELLED: "bg-gray-200 text-gray-700",
};

export default async function OrdersPage() {
    const user = await requireUser();

    const orders = await prisma.purchaseOrder.findMany({
        where:
            user.role === "INTERNAL"
                ? {}
                : { creatorId: user.id },

        include: {
            supplier: {
                select: { name: true },
            },
            department: {
                select: { name: true },
            },
            creator: {
                select: { name: true },
            },
        },

        orderBy: {
            createdAt: "desc",
        },
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Órdenes de compra
                    </h1>

                    <p className="mt-2 text-sm text-slate-600">
                        Consulta y administra las órdenes registradas.
                    </p>
                </div>

                <Link
                    href="/dashboard/orders/new"
                    className="rounded-lg bg-blue-900 px-5 py-3 text-sm font-medium text-white hover:bg-blue-800"
                >
                    + Nueva orden
                </Link>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                {orders.length === 0 ? (
                    <div className="px-6 py-16 text-center">
                        <h2 className="text-lg font-semibold text-slate-900">
                            No hay órdenes registradas
                        </h2>

                        <p className="mt-2 text-slate-500">
                            Crea tu primera orden de compra para comenzar.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-600">
                                <tr>
                                    <th className="px-5 py-4">Número</th>
                                    <th className="px-5 py-4">Proveedor</th>
                                    <th className="px-5 py-4">Departamento</th>
                                    <th className="px-5 py-4">Creador</th>
                                    <th className="px-5 py-4">Estado</th>
                                    <th className="px-5 py-4 text-right">Importe</th>
                                    <th className="px-5 py-4">Fecha</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {orders.map((order) => (
                                    <tr key={order.id} className="hover:bg-slate-50">
                                        <td className="px-5 py-4 font-medium text-blue-900">
                                            <Link
                                                href={`/dashboard/orders/${order.id}`}
                                                className="hover:underline"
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
                                            {order.creator.name}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-medium ${statusColors[order.status]
                                                    }`}
                                            >
                                                {statusLabels[order.status]}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-right font-semibold">
                                            {new Intl.NumberFormat("es-GT", {
                                                style: "currency",
                                                currency: order.currency,
                                            }).format(Number(order.total))}
                                        </td>

                                        <td className="px-5 py-4 text-slate-500">
                                            {new Intl.DateTimeFormat("es-GT", {
                                                day: "2-digit",
                                                month: "2-digit",
                                                year: "numeric",
                                                timeZone: "America/Guatemala",
                                            }).format(order.createdAt)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
