
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  purchaseOrderSchema,
  type PurchaseOrderInput,
} from "@/lib/validations/order";

import {
  createPurchaseOrder,
  updatePurchaseOrder,
} from "@/app/dashboard/orders/actions";

type Option = {
  id: string;
  name: string;
};

type OrderFormProps = {
  suppliers: Option[];
  departments: Option[];
  orderId?: string;
  initialData?: PurchaseOrderInput;
};

export default function OrderForm({
  suppliers,
  departments,
  orderId,
  initialData,
}: OrderFormProps) {
  const router = useRouter();

  const isEditing = Boolean(orderId);

  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PurchaseOrderInput>({
    resolver: zodResolver(purchaseOrderSchema),

    defaultValues: initialData ?? {
      description: "",
      supplierId: suppliers[0]?.id.trim() ?? "",
      departmentId: departments[0]?.id.trim() ?? "",
      currency: "GTQ",
      items: [
        {
          description: "",
          quantity: 1,
          unitPrice: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  async function onSubmit(data: PurchaseOrderInput) {
    if (saving) return;

    setServerError("");
    setSaving(true);

    try {
      const result = orderId
        ? await updatePurchaseOrder(orderId, data)
        : await createPurchaseOrder(data);

      if (!result.success) {
        setServerError(result.error);
        return;
      }

      router.push(
        orderId
          ? `/dashboard/orders/${orderId}`
          : "/dashboard/orders"
      );

      router.refresh();
    } catch (error) {
      console.error("Error al guardar la orden:", error);

      setServerError(
        "No se pudo guardar la orden. Inténtalo nuevamente."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6"
    >
      {/* PROVEEDOR Y DEPARTAMENTO */}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor="supplierId"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Proveedor
          </label>

          <select
            id="supplierId"
            {...register("supplierId")}
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="">
              Seleccionar proveedor
            </option>

            {suppliers.map((supplier) => (
              <option
                key={supplier.id}
                value={supplier.id.trim()}
              >
                {supplier.name}
              </option>
            ))}
          </select>

          {errors.supplierId && (
            <p
              role="alert"
              className="mt-1 text-sm text-red-600"
            >
              {errors.supplierId.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="departmentId"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Departamento
          </label>

          <select
            id="departmentId"
            {...register("departmentId")}
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="">
              Seleccionar departamento
            </option>

            {departments.map((department) => (
              <option
                key={department.id}
                value={department.id.trim()}
              >
                {department.name}
              </option>
            ))}
          </select>

          {errors.departmentId && (
            <p
              role="alert"
              className="mt-1 text-sm text-red-600"
            >
              {errors.departmentId.message}
            </p>
          )}
        </div>
      </div>

      {/* DESCRIPCIÓN GENERAL */}

      <div>
        <label
          htmlFor="description"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Descripción general
        </label>

        <textarea
          id="description"
          {...register("description")}
          rows={3}
          placeholder="Describe el propósito de la compra"
          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />

        {errors.description && (
          <p
            role="alert"
            className="mt-1 text-sm text-red-600"
          >
            {errors.description.message}
          </p>
        )}
      </div>

      {/* MONEDA */}

      <div>
        <label
          htmlFor="currency"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Moneda
        </label>

        <select
          id="currency"
          {...register("currency")}
          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        >
          <option value="GTQ">
            GTQ - Quetzales
          </option>

          <option value="USD">
            USD - Dólares
          </option>
        </select>

        {errors.currency && (
          <p
            role="alert"
            className="mt-1 text-sm text-red-600"
          >
            {errors.currency.message}
          </p>
        )}
      </div>

      {/* DETALLES DE LA ORDEN */}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Detalles de la orden
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Agrega los productos o servicios que deseas comprar.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              append({
                description: "",
                quantity: 1,
                unitPrice: 0,
              })
            }
            disabled={saving}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            + Agregar detalle
          </button>
        </div>

        {fields.map((field, index) => (
          <div
            key={field.id}
            className="rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-4 md:grid-cols-4">
              {/* PRODUCTO O SERVICIO */}

              <div className="md:col-span-2">
                <label
                  htmlFor={`item-description-${index}`}
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Producto o servicio
                </label>

                <input
                  id={`item-description-${index}`}
                  {...register(
                    `items.${index}.description`
                  )}
                  placeholder="Ej. Laptop Dell"
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />

                {errors.items?.[index]?.description && (
                  <p
                    role="alert"
                    className="mt-1 text-sm text-red-600"
                  >
                    {
                      errors.items[index]?.description
                        ?.message
                    }
                  </p>
                )}
              </div>

              {/* CANTIDAD */}

              <div>
                <label
                  htmlFor={`item-quantity-${index}`}
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Cantidad
                </label>

                <input
                  id={`item-quantity-${index}`}
                  type="number"
                  step="0.01"
                  min="0.01"
                  {...register(
                    `items.${index}.quantity`
                  )}
                  placeholder="Cantidad"
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />

                {errors.items?.[index]?.quantity && (
                  <p
                    role="alert"
                    className="mt-1 text-sm text-red-600"
                  >
                    {
                      errors.items[index]?.quantity
                        ?.message
                    }
                  </p>
                )}
              </div>

              {/* PRECIO UNITARIO */}

              <div>
                <label
                  htmlFor={`item-price-${index}`}
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Precio unitario
                </label>

                <input
                  id={`item-price-${index}`}
                  type="number"
                  step="0.01"
                  min="0"
                  {...register(
                    `items.${index}.unitPrice`
                  )}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />

                {errors.items?.[index]?.unitPrice && (
                  <p
                    role="alert"
                    className="mt-1 text-sm text-red-600"
                  >
                    {
                      errors.items[index]?.unitPrice
                        ?.message
                    }
                  </p>
                )}
              </div>
            </div>

            {/* ELIMINAR DETALLE */}

            {fields.length > 1 && (
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={saving}
                  className="text-sm font-medium text-red-600 transition hover:text-red-800 disabled:opacity-50"
                >
                  Eliminar detalle
                </button>
              </div>
            )}
          </div>
        ))}

        {errors.items?.root && (
          <p
            role="alert"
            className="text-sm text-red-600"
          >
            {errors.items.root.message}
          </p>
        )}
      </div>

      {/* ERRORES DEL SERVIDOR */}

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      {/* BOTONES DE ACCIÓN */}

      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-6">
        <button
          type="button"
          onClick={() => router.back()}
          disabled={saving}
          className="rounded-lg border border-slate-300 bg-white px-6 py-3 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Cancelar
        </button>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-900 px-6 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Guardando..."
            : isEditing
              ? "Guardar cambios"
              : "Guardar borrador"}
        </button>
      </div>
    </form>
  );
}
