
import "server-only";

import { requireInternalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type ApprovalStats = {
  name: string;
  count: number;
  totalHours: number;
  maxHours: number;
};

function formatHours(hours: number) {
  return `${hours.toFixed(1)} horas`;
}

export default async function ApprovalTimeReport({from,to,approverId}: {from?:string;to?:string;approverId?:string}) {
  await requireInternalUser();

  const approvals = await prisma.approval.findMany({
    where: {
      decision: {
        in: ["APPROVED", "REJECTED"],
      },
      decidedAt: {
        not: null,
      },
    },
    include: {
      approver: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  const stats = new Map<string, ApprovalStats>();

  for (const approval of approvals) {
    if (!approval.decidedAt) continue;

    const hours = Math.max(
      0,
      (approval.decidedAt.getTime() -
        approval.assignedAt.getTime()) /
        3600000
    );

    const key = approval.approver.id;

    const current = stats.get(key) ?? {
      name: approval.approver.name,
      count: 0,
      totalHours: 0,
      maxHours: 0,
    };

    current.count += 1;
    current.totalHours += hours;
    current.maxHours = Math.max(
      current.maxHours,
      hours
    );

    stats.set(key, current);
  }

  const results = Array.from(stats.values()).sort(
    (a, b) => b.totalHours / b.count - a.totalHours / a.count
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-2 text-lg font-semibold text-slate-900">
        3. Tiempo de aprobación por usuario
      </h2>

      <p className="mb-5 text-sm text-slate-500">
        Tiempo transcurrido entre la asignación y la decisión,
        incluyendo aprobaciones y rechazos.
      </p>

      {results.length === 0 ? (
        <p className="text-sm text-slate-500">
          Todavía no existen decisiones registradas.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Aprobador</th>
                <th className="px-4 py-3 text-right">
                  Decisiones
                </th>
                <th className="px-4 py-3 text-right">
                  Tiempo promedio
                </th>
                <th className="px-4 py-3 text-right">
                  Tiempo máximo
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {results.map((item) => (
                <tr key={item.name}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.name}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {item.count}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {formatHours(
                      item.totalHours / item.count
                    )}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {formatHours(item.maxHours)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
