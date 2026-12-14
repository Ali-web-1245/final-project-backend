import { z } from "zod";

export const createCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120),
    phone: z.string().min(7).max(20),
    email: z.string().email().optional().nullable(),
    address: z.string().max(255).optional().nullable(),
    notes: z.string().max(500).optional().nullable(),
  }),
});

export const updateCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120).optional(),
    phone: z.string().min(7).max(20).optional(),
    email: z.string().email().optional().nullable(),
    address: z.string().max(255).optional().nullable(),
    notes: z.string().max(500).optional().nullable(),
  }),
  params: z.object({ id: z.string().min(1) }),
});

export const customerIdSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});
