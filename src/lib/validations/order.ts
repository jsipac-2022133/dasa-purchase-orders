
import { z } from "zod";

export const orderItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(3, "La descripción debe tener al menos 3 caracteres.")
    .max(500, "La descripción es demasiado larga."),

  quantity: z.coerce
    .number<number>()
    .positive("La cantidad debe ser mayor que cero.")
    .max(999999, "La cantidad excede el máximo permitido."),

  unitPrice: z.coerce
    .number<number>()
    .nonnegative("El precio no puede ser negativo.")
    .max(999999999, "El precio excede el máximo permitido."),
});

export const purchaseOrderSchema = z.object({
  description: z
    .string()
    .trim()
    .max(1000, "La descripción no puede superar 1000 caracteres.")
    .optional(),

  supplierId: z
  .string()
  .trim()
  .pipe(z.uuid("Selecciona un proveedor válido.")),

departmentId: z
  .string()
  .trim()
  .pipe(z.uuid("Selecciona un departamento válido.")),

  currency: z.enum(["GTQ", "USD"]),

  items: z
    .array(orderItemSchema)
    .min(1, "Debes agregar al menos un producto o servicio."),
});

export type PurchaseOrderInput =
  z.infer<typeof purchaseOrderSchema>;
