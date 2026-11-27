
"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  purchaseOrderSchema,
  type PurchaseOrderInput,
} from "@/lib/validations/order";

type ActionResult =
  | { success: true; orderId: string }
  | { success: false; error: string };

export async function createPurchaseOrder(
  input: PurchaseOrderInput
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = purchaseOrderSchema.safeParse(input);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return {
      success: false,
      error: `${issue.path.join(".")}: ${issue.message}`,
    };
  }

  const data = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [supplier, department] = await Promise.all([
        tx.supplier.findFirst({
          where: { id: data.supplierId, active: true },
          select: { id: true },
        }),
        tx.department.findFirst({
          where: { id: data.departmentId, active: true },
          select: { id: true },
        }),
      ]);

      if (!supplier || !department) {
        throw new Error(
          "El proveedor o departamento seleccionado no es válido."
        );
      }

      // Los usuarios externos no pueden elegir libremente
      // un departamento ajeno a su perfil.
      if (
        user.role === "EXTERNAL" &&
        user.departmentId !== data.departmentId
      ) {
        throw new Error(
          "No tienes permiso para utilizar este departamento."
        );
      }

      const items = data.items.map((item) => {
        const quantity = new Prisma.Decimal(item.quantity);
        const unitPrice = new Prisma.Decimal(item.unitPrice);

        return {
          description: item.description,
          quantity,
          unitPrice,
          subtotal: quantity.mul(unitPrice),
        };
      });

      const total = items.reduce(
        (sum, item) => sum.plus(item.subtotal),
        new Prisma.Decimal(0)
      );

      const order = await tx.purchaseOrder.create({
        data: {
          orderNumber: `OC-${crypto.randomUUID()}`,
          description: data.description,
          currency: data.currency,
          total,
          status: "DRAFT",
          creatorId: user.id,
          supplierId: data.supplierId,
          departmentId: data.departmentId,
          items: {
            create: items,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "CREATE",
          entity: "PurchaseOrder",
          entityId: order.id,
          newValues: {
            orderNumber: order.orderNumber,
            status: order.status,
            currency: order.currency,
            total: order.total.toString(),
            creatorId: order.creatorId,
            supplierId: order.supplierId,
            departmentId: order.departmentId,
          },
        },
      });

      return order;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");

    return {
      success: true,
      orderId: result.id,
    };
  } catch (error) {
    console.error("Error al crear orden:", error);

    if (
      error instanceof Error &&
      (
        error.message.includes("departamento") ||
        error.message.includes("proveedor")
      )
    ) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: false,
      error: "No se pudo crear la orden. Inténtalo nuevamente.",
    };
  }
}


export async function updatePurchaseOrder(
  orderId: string,
  input: PurchaseOrderInput
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = purchaseOrderSchema.safeParse(input);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return {
      success: false,
      error: `${issue.path.join(".")}: ${issue.message}`,
    };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.findFirst({
        where: {
          id: orderId,
          status: "DRAFT",
          ...(user.role === "EXTERNAL"
            ? { creatorId: user.id }
            : {}),
        },
        include: { items: true },
      });

      if (!order) {
        throw new Error("ORDER_NOT_EDITABLE");
      }

      const data = parsed.data;

      const [supplier, department] = await Promise.all([
        tx.supplier.findFirst({
          where: { id: data.supplierId, active: true },
        }),
        tx.department.findFirst({
          where: { id: data.departmentId, active: true },
        }),
      ]);

      if (!supplier || !department) {
        throw new Error("INVALID_CATALOG");
      }

      if (
        user.role === "EXTERNAL" &&
        user.departmentId !== data.departmentId
      ) {
        throw new Error("FORBIDDEN_DEPARTMENT");
      }

      const items = data.items.map((item) => {
        const quantity = new Prisma.Decimal(item.quantity);
        const unitPrice = new Prisma.Decimal(item.unitPrice);

        return {
          description: item.description,
          quantity,
          unitPrice,
          subtotal: quantity.mul(unitPrice),
        };
      });

      const total = items.reduce(
        (sum, item) => sum.plus(item.subtotal),
        new Prisma.Decimal(0)
      );

      // La condición de estado también se verifica al actualizar.
      const changed = await tx.purchaseOrder.updateMany({
        where: {
          id: order.id,
          status: "DRAFT",
          ...(user.role === "EXTERNAL"
            ? { creatorId: user.id }
            : {}),
        },
        data: {
          description: data.description,
          supplierId: data.supplierId,
          departmentId: data.departmentId,
          currency: data.currency,
          total,
        },
      });

      if (changed.count !== 1) {
        throw new Error("ORDER_NOT_EDITABLE");
      }

      await tx.purchaseOrderItem.deleteMany({
        where: { orderId: order.id },
      });

      await tx.purchaseOrderItem.createMany({
        data: items.map((item) => ({
          ...item,
          orderId: order.id,
        })),
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "UPDATE",
          entity: "PurchaseOrder",
          entityId: order.id,
          oldValues: {
            description: order.description,
            supplierId: order.supplierId,
            departmentId: order.departmentId,
            currency: order.currency,
            total: order.total.toString(),
            items: order.items.map((item) => ({
              description: item.description,
              quantity: item.quantity.toString(),
              unitPrice: item.unitPrice.toString(),
            })),
          },
          newValues: {
            description: data.description,
            supplierId: data.supplierId,
            departmentId: data.departmentId,
            currency: data.currency,
            total: total.toString(),
            items: items.map((item) => ({
              description: item.description,
              quantity: item.quantity.toString(),
              unitPrice: item.unitPrice.toString(),
            })),
          },
        },
      });

      return order.id;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");
    revalidatePath(`/dashboard/orders/${orderId}`);

    return { success: true, orderId: updated };
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        ORDER_NOT_EDITABLE:
          "La orden no existe, no es tuya o ya no es un borrador.",
        INVALID_CATALOG:
          "El proveedor o departamento no es válido.",
        FORBIDDEN_DEPARTMENT:
          "No tienes permiso para utilizar ese departamento.",
      };

      if (messages[error.message]) {
        return { success: false, error: messages[error.message] };
      }
    }

    console.error("Error al actualizar orden:", error);

    return {
      success: false,
      error: "No se pudo actualizar la orden.",
    };
  }
}

export async function deletePurchaseOrder(
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await requireUser();

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.findFirst({
        where: {
          id: orderId,
          status: "DRAFT",
          ...(user.role === "EXTERNAL"
            ? { creatorId: user.id }
            : {}),
        },
        include: { items: true },
      });

      if (!order) {
        throw new Error("ORDER_NOT_EDITABLE");
      }

      const deleted = await tx.purchaseOrder.deleteMany({
        where: {
          id: order.id,
          status: "DRAFT",
          ...(user.role === "EXTERNAL"
            ? { creatorId: user.id }
            : {}),
        },
      });

      if (deleted.count !== 1) {
        throw new Error("ORDER_NOT_EDITABLE");
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "DELETE",
          entity: "PurchaseOrder",
          entityId: order.id,
          oldValues: {
            orderNumber: order.orderNumber,
            status: order.status,
            total: order.total.toString(),
            creatorId: order.creatorId,
            items: order.items.map((item) => ({
              description: item.description,
              quantity: item.quantity.toString(),
              unitPrice: item.unitPrice.toString(),
            })),
          },
        },
      });
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");

    return { success: true };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "ORDER_NOT_EDITABLE"
    ) {
      return {
        success: false,
        error: "La orden no existe o no puede eliminarse.",
      };
    }

    console.error("Error al eliminar orden:", error);

    return {
      success: false,
      error: "No se pudo eliminar la orden.",
    };
  }
}
