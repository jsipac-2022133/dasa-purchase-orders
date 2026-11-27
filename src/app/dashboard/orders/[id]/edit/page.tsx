
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import OrderForm from "@/components/orders/order-form";

export const dynamic = "force-dynamic";

export default async function EditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const order = await prisma.purchaseOrder.findFirst({
    where: {
      id,
      status: "DRAFT",
      ...(user.role === "EXTERNAL"
        ? { creatorId: user.id }
        : {}),
    },
    include: {
      items: true,
    },
  });

  if (!order) {
    notFound();
  }

  const [suppliers, departments] = await Promise.all([
    prisma.supplier.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: {
        active: true,
        ...(user.role === "EXTERNAL"
          ? { id: user.departmentId ?? "" }
          : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const initialData = {
    description: order.description ?? "",
    supplierId: order.supplierId.trim(),
    departmentId: order.departmentId.trim(),
    currency: order.currency as "GTQ" | "USD",
    items: order.items.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href={`/dashboard/orders/${order.id}`}
        className="text-sm font-medium text-blue-800 hover:underline"
      >
        ← Volver al detalle
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Editar orden de compra
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Modifica los datos de la orden en borrador.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <OrderForm
          suppliers={suppliers}
          departments={departments}
          orderId={order.id}
          initialData={initialData}
        />
      </div>
    </div>
  );
}
