import { z } from "zod";

export const createTransactionSchema = z.object({
  body: z.object({
    customerId: z.string().min(1),
    type: z.enum(["CREDIT", "PAYMENT"]),
    amount: z.number().positive(),
    note: z.string().max(500).optional().nullable(),
    reference: z.string().max(100).optional().nullable(),
  }),
});

export const customerLedgerSchema = z.object({
  params: z.object({ customerId: z.string().min(1) }),
});
