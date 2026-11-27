
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Option = {
  id: string;
  name: string;
};

type Props = {
  creators?: Option[];
  departments?: Option[];
  approvers?: Option[];
  suppliers?: Option[];
  showStatus?: boolean;
};

const statuses = [
  { id: "DRAFT", name: "Borrador" },
  { id: "PENDING_APPROVAL", name: "Pendiente" },
  { id: "APPROVED", name: "Aprobada" },
  { id: "REJECTED", name: "Rechazada" },
  { id: "CLOSED", name: "Cerrada" },
  { id: "CANCELLED", name: "Cancelada" },
];

export default function ReportFilters({
  creators,
  departments,
  approvers,
  suppliers,
  showStatus = false,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [from, setFrom] = useState(
    searchParams.get("from") ?? ""
  );
  const [to, setTo] = useState(
    searchParams.get("to") ?? ""
  );
  const [creator, setCreator] = useState(
    searchParams.get("creator") ?? ""
  );
  const [department, setDepartment] = useState(
    searchParams.get("department") ?? ""
  );
  const [approver, setApprover] = useState(
    searchParams.get("approver") ?? ""
  );
  const [supplier, setSupplier] = useState(
    searchParams.get("supplier") ?? ""
  );
  const [status, setStatus] = useState(
    searchParams.get("status") ?? ""
  );

  function applyFilters() {
    const params = new URLSearchParams();

    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (creator) params.set("creator", creator);
    if (department) params.set("department", department);
    if (approver) params.set("approver", approver);
    if (supplier) params.set("supplier", supplier);
    if (status) params.set("status", status);

    router.push(`?${params.toString()}`);
  }

  function clearFilters() {
    setFrom("");
    setTo("");
    setCreator("");
    setDepartment("");
    setApprover("");
    setSupplier("");
    setStatus("");

    router.push(window.location.pathname);
  }

  function renderSelect(
    label: string,
    value: string,
    setValue: (value: string) => void,
    options: Option[]
  ) {
    return (
      <label className="block text-sm font-medium text-slate-700">
        {label}
        <select
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
        >
          <option value="">Todos</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-lg font-semibold text-slate-900">
        Filtros de reportes
      </h2>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm font-medium text-slate-700">
          Fecha inicial
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Fecha final
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
          />
        </label>

        {creators &&
          renderSelect(
            "Creador",
            creator,
            setCreator,
            creators
          )}

        {departments &&
          renderSelect(
            "Departamento",
            department,
            setDepartment,
            departments
          )}

        {approvers &&
          renderSelect(
            "Aprobador",
            approver,
            setApprover,
            approvers
          )}

        {suppliers &&
          renderSelect(
            "Proveedor",
            supplier,
            setSupplier,
            suppliers
          )}

        {showStatus &&
          renderSelect(
            "Estado",
            status,
            setStatus,
            statuses
          )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={applyFilters}
          className="rounded-lg bg-blue-900 px-5 py-3 text-sm font-medium text-white hover:bg-blue-800"
        >
          Aplicar filtros
        </button>

        <button
          type="button"
          onClick={clearFilters}
          className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Limpiar filtros
        </button>
      </div>
    </section>
  );
}
