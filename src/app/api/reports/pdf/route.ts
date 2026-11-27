
import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportNames: Record<string, string> = {
  status: "Ordenes por estado",
  rejected: "Ordenes rechazadas",
  times: "Tiempos de aprobacion",
  overdue: "Aprobaciones vencidas",
  departments: "Gasto por departamento",
  suppliers: "Gasto por proveedor",
  history: "Historial propio",
};

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "");
}

export async function GET(request: NextRequest) {
  const user = await requireUser();

  const type =
    request.nextUrl.searchParams.get("type") ?? "status";

  if (!reportNames[type]) {
    return NextResponse.json(
      { error: "Reporte no valido." },
      { status: 400 }
    );
  }

  if (user.role !== "INTERNAL" && type !== "history") {
    return NextResponse.json(
      { error: "No tienes permiso para este reporte." },
      { status: 403 }
    );
  }

  const orders = await prisma.purchaseOrder.findMany({
    where:
      type === "history"
        ? { creatorId: user.id }
        : {},
    include: {
      supplier: { select: { name: true } },
      department: { select: { name: true } },
      approvals: {
        include: {
          approver: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const lines: string[] = [];

  if (type === "status") {
    const statuses = [
      "DRAFT",
      "PENDING_APPROVAL",
      "APPROVED",
      "REJECTED",
      "CLOSED",
      "CANCELLED",
    ];

    for (const status of statuses) {
      for (const currency of ["GTQ", "USD"]) {
        const matching = orders.filter(
          (order) =>
            order.status === status &&
            order.currency === currency
        );

        const total = matching.reduce(
          (sum, order) => sum + Number(order.total),
          0
        );

        lines.push(
          `${status} | ${currency} | ${matching.length} ordenes | ${total.toFixed(2)}`
        );
      }
    }
  }

  if (type === "rejected") {
    for (const order of orders) {
      for (const approval of order.approvals) {
        if (approval.decision === "REJECTED") {
          lines.push(
            `${order.orderNumber} | ${approval.approver.name} | ${approval.reason ?? "Sin motivo"}`
          );
        }
      }
    }
  }

  if (type === "times") {
    const stats = new Map<
      string,
      { count: number; total: number; max: number }
    >();

    for (const order of orders) {
      for (const approval of order.approvals) {
        if (!approval.decidedAt) continue;

        const hours =
          (approval.decidedAt.getTime() -
            approval.assignedAt.getTime()) /
          3600000;

        const name = approval.approver.name;

        const current = stats.get(name) ?? {
          count: 0,
          total: 0,
          max: 0,
        };

        current.count++;
        current.total += Math.max(0, hours);
        current.max = Math.max(current.max, hours);

        stats.set(name, current);
      }
    }

    for (const [name, stat] of stats) {
      lines.push(
        `${name} | ${stat.count} decisiones | Promedio ${(stat.total / stat.count).toFixed(1)} h | Maximo ${stat.max.toFixed(1)} h`
      );
    }
  }

  if (type === "overdue") {
    const now = new Date();

    for (const order of orders) {
      if (order.status !== "PENDING_APPROVAL") continue;

      for (const approval of order.approvals) {
        if (
          approval.decision === "PENDING" &&
          approval.dueAt &&
          approval.dueAt < now
        ) {
          lines.push(
            `${order.orderNumber} | ${approval.approver.name} | Vencio: ${approval.dueAt.toISOString().slice(0, 10)}`
          );
        }
      }
    }
  }

  if (type === "departments" || type === "suppliers") {
    const totals = new Map<string, number>();

    const filtered = orders.filter((order) =>
      type === "departments"
        ? ["APPROVED", "CLOSED"].includes(order.status)
        : order.status === "CLOSED"
    );

    for (const order of filtered) {
      const name =
        type === "departments"
          ? order.department.name
          : order.supplier.name;

      const key = `${name} (${order.currency})`;

      totals.set(
        key,
        (totals.get(key) ?? 0) + Number(order.total)
      );
    }

    for (const [name, total] of totals) {
      lines.push(`${name} | ${total.toFixed(2)}`);
    }
  }

  if (type === "history") {
    for (const order of orders) {
      lines.push(
        `${order.orderNumber} | ${order.status} | ${order.currency} ${Number(order.total).toFixed(2)}`
      );
    }
  }

  if (lines.length === 0) {
    lines.push("No existen registros para este reporte.");
  }

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(
    StandardFonts.HelveticaBold
  );

  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 45;

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  function drawHeader() {
    page.drawText("DASA - Sistema de Ordenes de Compra", {
      x: margin,
      y,
      size: 15,
      font: boldFont,
      color: rgb(0.08, 0.18, 0.35),
    });

    y -= 28;

    page.drawText(normalize(reportNames[type]), {
      x: margin,
      y,
      size: 12,
      font: boldFont,
    });

    y -= 20;

    page.drawText(
      `Generado: ${new Date().toLocaleString("es-GT", {
        timeZone: "America/Guatemala",
      })}`,
      {
        x: margin,
        y,
        size: 9,
        font,
      }
    );

    y -= 30;
  }

  drawHeader();

  for (const line of lines) {
    const normalized = normalize(line);

    // Dividir líneas largas para evitar desbordamientos.
    const words = normalized.split(/\s+/);
    const wrapped: string[] = [];
    let current = "";

    for (const word of words) {
      const candidate = current
        ? `${current} ${word}`
        : word;

      if (
        font.widthOfTextAtSize(candidate, 9) >
          pageWidth - margin * 2 &&
        current
      ) {
        wrapped.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }

    if (current) wrapped.push(current);

    for (const text of wrapped) {
      if (y < margin + 20) {
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        drawHeader();
      }

      page.drawText(text, {
        x: margin,
        y,
        size: 9,
        font,
        color: rgb(0.15, 0.2, 0.3),
      });

      y -= 17;
    }

    y -= 7;
  }

  const bytes = await pdf.save();

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        `attachment; filename="dasa-${type}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
