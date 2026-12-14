import { z } from "zod";

const saleItemSchema = z.object({
  productId: z.string().optional().nullable(),
  name: z.string().min(1).max(120),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
});

export const createSaleSchema = z.object({
  body: z.object({
    customerId: z.string().optional().nullable(),
    items: z.array(saleItemSchema).min(1),
    discount: z.number().nonnegative().default(0),
    paidAmount: z.number().nonnegative().default(0),
    note: z.string().max(500).optional().nullable(),
  }),
});

export const saleIdSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});
