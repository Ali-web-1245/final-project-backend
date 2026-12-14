import { z } from "zod";

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120),
    sku: z.string().max(60).optional().nullable(),
    price: z.number().nonnegative(),
    costPrice: z.number().nonnegative().optional().nullable(),
    quantity: z.number().int().nonnegative().default(0),
    lowStockThreshold: z.number().int().nonnegative().default(5),
    unit: z.string().max(30).optional().nullable(),
    categoryId: z.string().optional().nullable(),
  }),
});

export const updateProductSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().min(2).max(120).optional(),
    sku: z.string().max(60).optional().nullable(),
    price: z.number().nonnegative().optional(),
    costPrice: z.number().nonnegative().optional().nullable(),
    quantity: z.number().int().nonnegative().optional(),
    lowStockThreshold: z.number().int().nonnegative().optional(),
    unit: z.string().max(30).optional().nullable(),
    categoryId: z.string().optional().nullable(),
  }),
});

export const productIdSchema = z.object({ params: z.object({ id: z.string().min(1) }) });
