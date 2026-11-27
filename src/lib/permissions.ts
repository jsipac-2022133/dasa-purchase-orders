
import "server-only";

import type { UserRole } from "@prisma/client";

type AuthenticatedUser = {
  id: string;
  role: UserRole;
  active: boolean;
};

type OrderOwnership = {
  creatorId: string;
};

export function canViewOrder(
  user: AuthenticatedUser,
  order: OrderOwnership
): boolean {
  if (!user.active) {
    return false;
  }

  return (
    user.role === "INTERNAL" ||
    order.creatorId === user.id
  );
}

export function canManageApprovals(
  user: AuthenticatedUser
): boolean {
  return user.active && user.role === "INTERNAL";
}

export function canViewAdministrativeReports(
  user: AuthenticatedUser
): boolean {
  return user.active && user.role === "INTERNAL";
}

export function canModifyOrder(
  user: AuthenticatedUser,
  order: OrderOwnership & { status: string }
): boolean {
  if (!canViewOrder(user, order)) {
    return false;
  }

  return order.status === "DRAFT";
}
