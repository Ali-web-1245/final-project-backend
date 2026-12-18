import { z } from "zod";

export const createPaymentRequestSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    amount: z.number().positive().optional(),
    returnUrl: z.string().url().optional(),
    cancelUrl: z.string().url().optional(),
    source: z.enum(["hosted", "mobile", "popup"]).optional(),
  }),
});

export const saleIdParamsSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});

export const paymentRequestIdSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});
