
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  approveOrder,
  rejectOrder,
} from "@/app/dashboard/approvals/actions";

type Props = {
  orderId: string;
};

export default function ApprovalActions({ orderId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleApprove() {
    if (!window.confirm("¿Confirmas la aprobación de esta orden?")) {
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await approveOrder(orderId);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage(result.message);
      router.refresh();
    } catch {
      setError("No se pudo aprobar la orden.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReject() {
    if (reason.trim().length < 5) {
      setError("El motivo debe tener al menos 5 caracteres.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await rejectOrder(orderId, reason);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage(result.message);
      router.refresh();
    } catch {
      setError("No se pudo rechazar la orden.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-3 sm:w-72">
      <button
        type="button"
        onClick={handleApprove}
        disabled={loading}
        className="w-full rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800 disabled:opacity-50"
      >
        {loading ? "Procesando..." : "Aprobar"}
      </button>

      <button
        type="button"
        onClick={() => setShowReject(!showReject)}
        disabled={loading}
        className="w-full rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-50"
      >
        Rechazar
      </button>

      {showReject && (
        <div className="space-y-2">
          <label
            htmlFor={`reason-${orderId}`}
            className="block text-sm font-medium text-slate-700"
          >
            Motivo del rechazo
          </label>

          <textarea
            id={`reason-${orderId}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Explica el motivo..."
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
          />

          <button
            type="button"
            onClick={handleReject}
            disabled={loading || reason.trim().length < 5}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
          >
            Confirmar rechazo
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}
    </div>
  );
}
