
"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

type ActionResult =
  | { success: true; message: string }
  | { success: false; error: string };

const idSchema = z.string().trim().uuid();

function refreshOrder(orderId: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/my-reports");
}

function handleError(error: unknown): ActionResult {
  if (error instanceof Error) {
    if (error.message === "INVALID_STATUS") {
      return {
        success: false,
        error: "La orden no está en un estado permitido.",
      };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        success: false,
        error: "La orden cambió. Inténtalo nuevamente.",
      };
    }
  }

  console.error("Error al cambiar estado de orden:", error);

  return {
    success: false,
    error: "No se pudo completar la operación.",
  };
}

// CERRAR UNA ORDEN APROBADA

export async function closePurchaseOrder(
  orderId: string
): Promise<ActionResult> {
  const user = await requireUser();

  if (user.role !== "INTERNAL" || !user.active) {
    return {
      success: false,
      error: "No tienes permiso para cerrar órdenes.",
    };
  }

  if (!idSchema.safeParse(orderId).success) {
    return {
      success: false,
      error: "Identificador de orden inválido.",
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const now = new Date();

        const changed = await tx.purchaseOrder.updateMany({
          where: {
            id: orderId,
            status: "APPROVED",
          },
          data: {
            status: "CLOSED",
            closedAt: now,
          },
        });

        if (changed.count !== 1) {
          throw new Error("INVALID_STATUS");
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "PurchaseOrder",
            entityId: orderId,
            oldValues: {
              status: "APPROVED",
            },
            newValues: {
              status: "CLOSED",
              closedAt: now.toISOString(),
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    refreshOrder(orderId);

    return {
      success: true,
      message: "Orden cerrada correctamente.",
    };
  } catch (error) {
    return handleError(error);
  }
}

// CANCELAR UNA ORDEN EN BORRADOR

export async function cancelPurchaseOrder(
  orderId: string
): Promise<ActionResult> {
  const user = await requireUser();

  if (!idSchema.safeParse(orderId).success) {
    return {
      success: false,
      error: "Identificador de orden inválido.",
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const now = new Date();

        const changed = await tx.purchaseOrder.updateMany({
          where: {
            id: orderId,
            status: "DRAFT",
            ...(user.role === "EXTERNAL"
              ? { creatorId: user.id }
              : {}),
          },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
          },
        });

        if (changed.count !== 1) {
          throw new Error("INVALID_STATUS");
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "PurchaseOrder",
            entityId: orderId,
            oldValues: {
              status: "DRAFT",
            },
            newValues: {
              status: "CANCELLED",
              cancelledAt: now.toISOString(),
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    refreshOrder(orderId);

    return {
      success: true,
      message: "Orden cancelada correctamente.",
    };
  } catch (error) {
    return handleError(error);
  }
}
