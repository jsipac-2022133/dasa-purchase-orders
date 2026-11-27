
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

const rejectionSchema = z
  .string()
  .trim()
  .min(5, "El motivo debe tener al menos 5 caracteres.")
  .max(1000, "El motivo no puede superar 1000 caracteres.");

function refreshOrders(orderId: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath("/dashboard/approvals");
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const messages: Record<string, string> = {
      ORDER_NOT_FOUND:
        "La orden no existe o no tienes permiso para acceder.",
      INVALID_STATUS:
        "La orden no se encuentra en el estado requerido.",
      INVALID_ORDER:
        "La orden debe contener productos y un importe mayor que cero.",
      NO_APPROVERS:
        "No hay aprobadores internos disponibles.",
      NOT_ASSIGNED:
        "No tienes una aprobación pendiente asignada.",
      APPROVAL_LIMIT:
        "Tu límite no permite realizar esta aprobación.",
      CONCURRENT_CHANGE:
        "La orden fue modificada. Actualiza la página.",
      INVALID_SECOND_APPROVER:
        "No existe un segundo aprobador con límite suficiente.",
    };

    if (messages[error.message]) {
      return messages[error.message];
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return "La operación tuvo un conflicto. Inténtalo nuevamente.";
    }
  }

  console.error("Error en el proceso de aprobación:", error);

  return "No se pudo completar la operación.";
}

// ----------------------------------------------------
// ENVIAR ORDEN A APROBACIÓN
// ----------------------------------------------------

export async function submitOrderForApproval(
  orderId: string
): Promise<ActionResult> {
  const user = await requireUser();

  if (!idSchema.safeParse(orderId).success) {
    return {
      success: false,
      error: "El identificador de la orden no es válido.",
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const order = await tx.purchaseOrder.findFirst({
          where: {
            id: orderId,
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
          throw new Error("ORDER_NOT_FOUND");
        }

        if (
          order.items.length === 0 ||
          order.total.lte(0)
        ) {
          throw new Error("INVALID_ORDER");
        }

        // Seleccionar un aprobador interno activo,
        // diferente del creador de la orden.
        // Se prioriza el límite más bajo para permitir
        // demostrar el proceso de aprobación multinivel.
        const firstApprover = await tx.user.findFirst({
          where: {
            role: "INTERNAL",
            active: true,
            id: {
              not: order.creatorId,
            },
          },
          orderBy: [
            { approvalLimit: "asc" },
            { id: "asc" },
          ],
        });

        if (!firstApprover) {
          throw new Error("NO_APPROVERS");
        }

        // Verificar anticipadamente que exista un segundo
        // aprobador si el primero no cubre el importe.
        if (firstApprover.approvalLimit.lt(order.total)) {
          const secondApprover = await tx.user.findFirst({
            where: {
              role: "INTERNAL",
              active: true,
              id: {
                notIn: [
                  firstApprover.id,
                  order.creatorId,
                ],
              },
              approvalLimit: {
                gte: order.total,
              },
            },
          });

          if (!secondApprover) {
            throw new Error("INVALID_SECOND_APPROVER");
          }
        }

        const now = new Date();

        const changed = await tx.purchaseOrder.updateMany({
          where: {
            id: order.id,
            status: "DRAFT",
          },
          data: {
            status: "PENDING_APPROVAL",
            submittedAt: now,
          },
        });

        if (changed.count !== 1) {
          throw new Error("CONCURRENT_CHANGE");
        }

        await tx.approval.create({
          data: {
            orderId: order.id,
            approverId: firstApprover.id,
            level: 1,
            decision: "PENDING",
            assignedAt: now,
            dueAt: new Date(
              now.getTime() + 48 * 60 * 60 * 1000
            ),
          },
        });

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "PurchaseOrder",
            entityId: order.id,
            oldValues: {
              status: "DRAFT",
            },
            newValues: {
              status: "PENDING_APPROVAL",
              approverId: firstApprover.id,
              submittedAt: now.toISOString(),
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    refreshOrders(orderId);

    return {
      success: true,
      message: "Orden enviada a aprobación correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

// ----------------------------------------------------
// APROBAR ORDEN
// ----------------------------------------------------

export async function approveOrder(
  orderId: string
): Promise<ActionResult> {
  const user = await requireUser();

  if (user.role !== "INTERNAL" || !user.active) {
    return {
      success: false,
      error: "No tienes permiso para aprobar órdenes.",
    };
  }

  if (!idSchema.safeParse(orderId).success) {
    return {
      success: false,
      error: "El identificador de la orden no es válido.",
    };
  }

  try {
    const message = await prisma.$transaction(
      async (tx) => {
        const order = await tx.purchaseOrder.findFirst({
          where: {
            id: orderId,
            status: "PENDING_APPROVAL",
          },
          include: {
            approvals: {
              orderBy: {
                level: "asc",
              },
            },
          },
        });

        if (!order) {
          throw new Error("INVALID_STATUS");
        }

        const pending = order.approvals.find(
          (approval) => approval.decision === "PENDING"
        );

        if (
          !pending ||
          pending.approverId !== user.id
        ) {
          throw new Error("NOT_ASSIGNED");
        }

        // El creador no puede aprobar su propia orden.
        if (order.creatorId === user.id) {
          throw new Error("NOT_ASSIGNED");
        }

        // En el segundo nivel, el aprobador debe tener
        // un límite suficiente para cubrir la orden.
        if (
          pending.level === 2 &&
          user.approvalLimit.lt(order.total)
        ) {
          throw new Error("APPROVAL_LIMIT");
        }

        const now = new Date();

        const changed = await tx.approval.updateMany({
          where: {
            id: pending.id,
            decision: "PENDING",
            approverId: user.id,
          },
          data: {
            decision: "APPROVED",
            decidedAt: now,
          },
        });

        if (changed.count !== 1) {
          throw new Error("CONCURRENT_CHANGE");
        }

        const requiresSecondApproval =
          pending.level === 1 &&
          order.total.gt(user.approvalLimit);

        if (requiresSecondApproval) {
          const secondApprover = await tx.user.findFirst({
            where: {
              role: "INTERNAL",
              active: true,
              approvalLimit: {
                gte: order.total,
              },
              id: {
                notIn: [
                  user.id,
                  order.creatorId,
                ],
              },
            },
            orderBy: [
              { approvalLimit: "asc" },
              { id: "asc" },
            ],
          });

          if (!secondApprover) {
            throw new Error("INVALID_SECOND_APPROVER");
          }

          await tx.approval.create({
            data: {
              orderId: order.id,
              approverId: secondApprover.id,
              level: 2,
              decision: "PENDING",
              assignedAt: now,
              dueAt: new Date(
                now.getTime() + 48 * 60 * 60 * 1000
              ),
            },
          });

          await tx.auditLog.create({
            data: {
              userId: user.id,
              action: "UPDATE",
              entity: "Approval",
              entityId: pending.id,
              oldValues: {
                decision: "PENDING",
              },
              newValues: {
                decision: "APPROVED",
                level: 1,
                secondApproverId: secondApprover.id,
                decidedAt: now.toISOString(),
              },
            },
          });

          return "Primera aprobación registrada. La orden requiere una segunda aprobación.";
        }

        const orderChanged =
          await tx.purchaseOrder.updateMany({
            where: {
              id: order.id,
              status: "PENDING_APPROVAL",
            },
            data: {
              status: "APPROVED",
              approvedAt: now,
            },
          });

        if (orderChanged.count !== 1) {
          throw new Error("CONCURRENT_CHANGE");
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "Approval",
            entityId: pending.id,
            oldValues: {
              decision: "PENDING",
            },
            newValues: {
              decision: "APPROVED",
              level: pending.level,
              decidedAt: now.toISOString(),
            },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "PurchaseOrder",
            entityId: order.id,
            oldValues: {
              status: "PENDING_APPROVAL",
            },
            newValues: {
              status: "APPROVED",
              approvedAt: now.toISOString(),
            },
          },
        });

        return "Orden aprobada correctamente.";
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    refreshOrders(orderId);

    return {
      success: true,
      message,
    };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

// ----------------------------------------------------
// RECHAZAR ORDEN
// ----------------------------------------------------

export async function rejectOrder(
  orderId: string,
  reason: string
): Promise<ActionResult> {
  const user = await requireUser();

  if (user.role !== "INTERNAL" || !user.active) {
    return {
      success: false,
      error: "No tienes permiso para rechazar órdenes.",
    };
  }

  const parsedId = idSchema.safeParse(orderId);
  const parsedReason = rejectionSchema.safeParse(reason);

  if (!parsedId.success) {
    return {
      success: false,
      error: "El identificador de la orden no es válido.",
    };
  }

  if (!parsedReason.success) {
    return {
      success: false,
      error: parsedReason.error.issues[0].message,
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const order = await tx.purchaseOrder.findFirst({
          where: {
            id: orderId,
            status: "PENDING_APPROVAL",
          },
          include: {
            approvals: true,
          },
        });

        if (!order) {
          throw new Error("INVALID_STATUS");
        }

        const pending = order.approvals.find(
          (approval) => approval.decision === "PENDING"
        );

        if (
          !pending ||
          pending.approverId !== user.id ||
          order.creatorId === user.id
        ) {
          throw new Error("NOT_ASSIGNED");
        }

        const now = new Date();

        const changed = await tx.approval.updateMany({
          where: {
            id: pending.id,
            decision: "PENDING",
            approverId: user.id,
          },
          data: {
            decision: "REJECTED",
            reason: parsedReason.data,
            decidedAt: now,
          },
        });

        if (changed.count !== 1) {
          throw new Error("CONCURRENT_CHANGE");
        }

        const orderChanged =
          await tx.purchaseOrder.updateMany({
            where: {
              id: order.id,
              status: "PENDING_APPROVAL",
            },
            data: {
              status: "REJECTED",
              rejectedAt: now,
            },
          });

        if (orderChanged.count !== 1) {
          throw new Error("CONCURRENT_CHANGE");
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "Approval",
            entityId: pending.id,
            oldValues: {
              decision: "PENDING",
            },
            newValues: {
              decision: "REJECTED",
              reason: parsedReason.data,
              decidedAt: now.toISOString(),
            },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UPDATE",
            entity: "PurchaseOrder",
            entityId: order.id,
            oldValues: {
              status: "PENDING_APPROVAL",
            },
            newValues: {
              status: "REJECTED",
              rejectedBy: user.id,
              reason: parsedReason.data,
              rejectedAt: now.toISOString(),
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    refreshOrders(orderId);

    return {
      success: true,
      message: "Orden rechazada correctamente.",
    };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}
