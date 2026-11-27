
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  closePurchaseOrder,
  cancelPurchaseOrder,
} from "@/app/dashboard/orders/lifecycle-actions";

type Props = {
  orderId: string;
  status: string;
  isInternal: boolean;
};

export default function LifecycleButtons({
  orderId,
  status,
  isInternal,
}: Props) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const canClose =
    isInternal && status === "APPROVED";

  const canCancel = status === "DRAFT";

  if (!canClose && !canCancel) {
    return null;
  }

  async function execute(action: "close" | "cancel") {
    const question =
      action === "close"
        ? "¿Confirmas el cierre de esta orden?"
        : "¿Confirmas la cancelación de esta orden?";

    if (!window.confirm(question)) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result =
        action === "close"
          ? await closePurchaseOrder(orderId)
          : await cancelPurchaseOrder(orderId);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage(result.message);
      router.refresh();
    } catch {
      setError("Ocurrió un error al procesar la orden.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {canClose && (
          <button
            type="button"
            onClick={() => execute("close")}
            disabled={loading}
            className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? "Procesando..." : "Cerrar orden"}
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            onClick={() => execute("cancel")}
            disabled={loading}
            className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {loading ? "Procesando..." : "Cancelar orden"}
          </button>
        )}
      </div>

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
