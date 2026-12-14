import { z } from "zod";

export const createExpenseSchema = z.object({
  body: z.object({
    category: z.string().min(2).max(80),
    amount: z.number().positive(),
    note: z.string().max(500).optional().nullable(),
    expenseDate: z.string().datetime().optional(),
  }),
});

export const updateExpenseSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    category: z.string().min(2).max(80).optional(),
    amount: z.number().positive().optional(),
    note: z.string().max(500).optional().nullable(),
    expenseDate: z.string().datetime().optional(),
  }),
});

export const expenseIdSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});
