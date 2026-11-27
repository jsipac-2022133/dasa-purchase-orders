
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitOrderForApproval } from "@/app/dashboard/approvals/actions";

type Props = {
  orderId: string;
};

export default function SubmitOrderButton({ orderId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit() {
    if (!window.confirm("¿Enviar esta orden a aprobación?")) {
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await submitOrderForApproval(orderId);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage(result.message);
      router.refresh();
    } catch {
      setError("No se pudo enviar la orden.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleSubmit}
        disabled={loading}
        className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {loading ? "Enviando..." : "Enviar a aprobación"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="mt-2 text-sm text-green-700">
          {message}
        </p>
      )}
    </div>
  );
}
