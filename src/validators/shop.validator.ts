import { z } from "zod";

export const createShopSchema = z.object({
  body: z.object({
    shopName: z.string().min(2).max(120),
    ownerName: z.string().min(2).max(120),
    phone: z.string().min(7).max(20),
    businessType: z.string().min(2).max(80),
    address: z.string().max(255).optional(),
  }),
});

export const updateShopSchema = z.object({
  body: z.object({
    shopName: z.string().min(2).max(120).optional(),
    ownerName: z.string().min(2).max(120).optional(),
    phone: z.string().min(7).max(20).optional(),
    businessType: z.string().min(2).max(80).optional(),
    address: z.string().max(255).optional().nullable(),
  }),
});
