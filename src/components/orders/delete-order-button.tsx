
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { deletePurchaseOrder } from "@/app/dashboard/orders/actions";

type Props = {
  orderId: string;
};

export default function DeleteOrderButton({
  orderId,
}: Props) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    const confirmed = window.confirm(
      "¿Estás seguro de eliminar esta orden? Esta acción no se puede deshacer."
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");

    try {
      const result = await deletePurchaseOrder(orderId);

      if (!result.success) {
        setError(result.error ?? "No se pudo eliminar la orden.");
        return;
      }

      router.replace("/dashboard/orders");
      router.refresh();
    } catch {
      setError("Ocurrió un error al eliminar la orden.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="rounded-lg bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
      >
        {loading ? "Eliminando..." : "Eliminar orden"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
