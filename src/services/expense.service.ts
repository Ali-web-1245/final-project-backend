import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal, toMoney } from "../utils/money";

export const expenseService = {
  async create(shopId: string, data: { category: string; amount: number; note?: string | null; expenseDate?: string }) {
    return prisma.expense.create({
      data: {
        shopId,
        category: data.category,
        amount: decimal(data.amount),
        note: data.note ?? null,
        expenseDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
      },
    });
  },

  async list(shopId: string, category?: string) {
    return prisma.expense.findMany({
      where: { shopId, ...(category ? { category: { equals: category, mode: "insensitive" } } : {}) },
      orderBy: { expenseDate: "desc" },
    });
  },

  async getById(shopId: string, id: string) {
    const exp = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!exp) throw new AppError("Expense not found", 404);
    return exp;
  },

  async update(shopId: string, id: string, data: { category?: string; amount?: number; note?: string | null; expenseDate?: string }) {
    const existing = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Expense not found", 404);
    return prisma.expense.update({
      where: { id },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.amount !== undefined ? { amount: decimal(data.amount) } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
        ...(data.expenseDate !== undefined ? { expenseDate: new Date(data.expenseDate) } : {}),
      },
    });
  },

  async remove(shopId: string, id: string) {
    const existing = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Expense not found", 404);
    await prisma.expense.delete({ where: { id } });
    return { id };
  },

  async summary(shopId: string) {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [daily, monthly, byCategory] = await Promise.all([
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: startOfDay } }, _sum: { amount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: startOfMonth } }, _sum: { amount: true }, _count: true }),
      prisma.expense.groupBy({ by: ["category"], where: { shopId, expenseDate: { gte: startOfMonth } }, _sum: { amount: true }, _count: true }),
    ]);

    return {
      daily: { total: toMoney(daily._sum.amount ?? 0), count: daily._count },
      monthly: { total: toMoney(monthly._sum.amount ?? 0), count: monthly._count },
      byCategory: byCategory.map((c: (typeof byCategory)[number]) => ({ category: c.category, total: toMoney(c._sum.amount ?? 0), count: c._count })),
    };
  },
};
