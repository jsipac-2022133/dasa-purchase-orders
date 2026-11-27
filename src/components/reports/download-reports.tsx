
"use client";

import { useSearchParams } from "next/navigation";

type ReportType =
  | "status"
  | "rejected"
  | "times"
  | "overdue"
  | "departments"
  | "suppliers"
  | "history";

type Props = {
  types: ReportType[];
};

const reportLabels: Record<ReportType, string> = {
  status: "Órdenes por estado",
  rejected: "Órdenes rechazadas",
  times: "Tiempos de aprobación",
  overdue: "Pendientes vencidas",
  departments: "Gasto por departamento",
  suppliers: "Gasto por proveedor",
  history: "Historial propio",
};

export default function DownloadReports({ types }: Props) {
  const searchParams = useSearchParams();

  function getDownloadUrl(type: ReportType) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("type", type);

    return `/api/reports/pdf?${params.toString()}`;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">
        Exportar reportes PDF
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        Descarga los reportes utilizando los filtros
        seleccionados.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        {types.map((type) => (
          <a
            key={type}
            href={getDownloadUrl(type)}
            className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            Descargar {reportLabels[type]}
          </a>
        ))}
      </div>
    </section>
  );
}
