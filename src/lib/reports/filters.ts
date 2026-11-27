
import { z } from "zod";

const optionalId = z
  .union([z.uuid(), z.literal("")])
  .optional();

const optionalDate = z
  .union([
    z.iso.date(),
    z.literal(""),
  ])
  .optional();

export const reportFiltersSchema = z
  .object({
    from: optionalDate,
    to: optionalDate,
    creator: optionalId,
    department: optionalId,
    approver: optionalId,
    supplier: optionalId,
    status: z
      .enum([
        "DRAFT",
        "PENDING_APPROVAL",
        "APPROVED",
        "REJECTED",
        "CLOSED",
        "CANCELLED",
        "",
      ])
      .optional(),
  })
  .refine(
    (data) =>
      !data.from ||
      !data.to ||
      data.from <= data.to,
    {
      message:
        "La fecha inicial no puede ser posterior a la final.",
      path: ["to"],
    }
  );

export type ReportFilters = z.infer<
  typeof reportFiltersSchema
>;

export function parseReportFilters(
  params: Record<string, string | string[] | undefined>
) {
  return reportFiltersSchema.safeParse({
    from: params.from,
    to: params.to,
    creator: params.creator,
    department: params.department,
    approver: params.approver,
    supplier: params.supplier,
    status: params.status,
  });
}

export function getDateRange(filters: ReportFilters) {
  const from = filters.from
    ? new Date(`${filters.from}T06:00:00.000Z`)
    : undefined;

  const to = filters.to
    ? new Date(new Date(`${filters.to}T06:00:00.000Z`).getTime() + 86400000 - 1)
    : undefined;

  return {
    ...(from ? { gte: from } : {}),
    ...(to ? { lte: to } : {}),
  };
}
