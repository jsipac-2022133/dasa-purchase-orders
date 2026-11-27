import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseReportFilters, getDateRange } from "@/lib/reports/filters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportNames: Record<string, string> = {
  status: "Ordenes por estado", rejected: "Ordenes rechazadas",
  times: "Tiempos de aprobacion", overdue: "Aprobaciones vencidas",
  departments: "Gasto por departamento", suppliers: "Gasto por proveedor",
  history: "Historial propio",
};
function normalize(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
}

export async function GET(request: NextRequest) {
  const user = await requireUser();
  const type = request.nextUrl.searchParams.get("type") ?? "status";
  if (!Object.prototype.hasOwnProperty.call(reportNames, type)) {
    return NextResponse.json({ error: "Reporte no valido" }, { status: 400 });
  }
  if (user.role !== "INTERNAL" && !["status", "history"].includes(type)) {
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  }
  if (type === "history" && user.role !== "EXTERNAL") {
    return NextResponse.json({ error: "Reporte exclusivo de usuarios externos" }, { status: 403 });
  }
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = parseReportFilters(params);
  if (!parsed.success) {
    return NextResponse.json({ error: "Filtros invalidos", details: parsed.error.flatten() }, { status: 400 });
  }
  const f = parsed.data;
  const range = getDateRange(f);
  const inPeriod = (date: Date | null) => !!date && (!range.gte || date >= range.gte) && (!range.lte || date <= range.lte);
  const orders = await prisma.purchaseOrder.findMany({
    where: user.role === "EXTERNAL" ? { creatorId: user.id } : {},
    include: {
      supplier: { select: { name: true } },
      department: { select: { name: true } },
      approvals: { include: { approver: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  const lines: string[] = [];

  if (type === "status") {
    const matching = orders.filter(o => inPeriod(o.createdAt) && (!f.creator || o.creatorId === f.creator) && (!f.department || o.departmentId === f.department));
    for (const status of ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "CLOSED", "CANCELLED"]) {
      for (const currency of [...new Set(matching.map(o => o.currency))]) {
        const group = matching.filter(o => o.status === status && o.currency === currency);
        lines.push(`${status} | ${currency} | ${group.length} ordenes | ${group.reduce((s,o) => s + Number(o.total),0).toFixed(2)}`);
      }
    }
  }
  if (type === "rejected") {
    for (const o of orders) for (const a of o.approvals) {
      if (a.decision === "REJECTED" && inPeriod(a.decidedAt) && (!f.creator || o.creatorId === f.creator) && (!f.approver || a.approverId === f.approver)) {
        lines.push(`${o.orderNumber} | ${a.approver.name} | ${a.decidedAt?.toISOString().slice(0,10) ?? ""} | ${a.reason ?? "Sin motivo"}`);
      }
    }
  }
  if (type === "times") {
    const stats = new Map<string, { name: string; count: number; total: number; max: number }>();
    for (const o of orders) for (const a of o.approvals) {
      if (!["APPROVED", "REJECTED"].includes(a.decision) || !inPeriod(a.decidedAt) || (f.approver && a.approverId !== f.approver)) continue;
      const hours = Math.max(0, (a.decidedAt!.getTime() - a.assignedAt.getTime()) / 3600000);
      const s = stats.get(a.approverId) ?? { name: a.approver.name, count: 0, total: 0, max: 0 };
      s.count++; s.total += hours; s.max = Math.max(s.max, hours); stats.set(a.approverId,s);
    }
    for (const s of stats.values()) lines.push(`${s.name} | ${s.count} decisiones | promedio ${(s.total/s.count).toFixed(2)} h | maximo ${s.max.toFixed(2)} h`);
  }
  if (type === "overdue") {
    const now = new Date();
    for (const o of orders) if (o.status === "PENDING_APPROVAL") for (const a of o.approvals) {
      if (a.decision === "PENDING" && a.dueAt && a.dueAt < now && (!f.approver || a.approverId === f.approver)) {
        lines.push(`${o.orderNumber} | ${a.approver.name} | ${Math.floor((now.getTime()-a.dueAt.getTime())/86400000)} dias vencidos`);
      }
    }
  }
  if (type === "departments" || type === "suppliers") {
    const totals = new Map<string, { name: string; currency: string; amount: number }>();
    for (const o of orders) {
      if (!inPeriod(o.createdAt)) continue;
      if (type === "departments" && (!["APPROVED", "CLOSED"].includes(o.status) || (f.department && o.departmentId !== f.department))) continue;
      if (type === "suppliers" && (o.status !== "CLOSED" || (f.supplier && o.supplierId !== f.supplier))) continue;
      const id = type === "departments" ? o.departmentId : o.supplierId;
      const name = type === "departments" ? o.department.name : o.supplier.name;
      const key = `${id}:${o.currency}`;
      const s = totals.get(key) ?? { name, currency: o.currency, amount: 0 };
      s.amount += Number(o.total); totals.set(key,s);
    }
    for (const s of totals.values()) lines.push(`${s.name} | ${s.currency} ${s.amount.toFixed(2)}`);
  }
  if (type === "history") {
    for (const o of orders) {
      if (!inPeriod(o.createdAt) || (f.status && o.status !== f.status)) continue;
      lines.push(`${o.orderNumber} | ${o.status} | ${o.currency} ${Number(o.total).toFixed(2)} | ${o.createdAt.toISOString().slice(0,10)}`);
      for (const a of o.approvals) lines.push(`  Nivel ${a.level} | ${a.decision} | ${a.decidedAt?.toISOString().slice(0,10) ?? "Pendiente"} | ${a.reason ?? ""}`);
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
