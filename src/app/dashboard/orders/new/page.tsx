
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import OrderForm from "@/components/orders/order-form";

export default async function NewOrderPage() {
  const user = await requireUser();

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

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Nueva orden de compra
        </h1>

        <p className="mt-2 text-slate-600">
          Completa los datos para registrar una orden en borrador.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <OrderForm
          suppliers={suppliers}
          departments={departments}
        />
      </div>
    </div>
  );
}
