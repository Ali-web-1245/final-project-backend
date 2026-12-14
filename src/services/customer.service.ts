import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { toMoney } from "../utils/money";

export const customerService = {
  async create(shopId: string, data: { name: string; phone: string; email?: string | null; address?: string | null; notes?: string | null }) {
    return prisma.customer.create({ data: { ...data, shopId } });
  },

  async list(shopId: string, search?: string) {
    const where: any = { shopId };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }
    const customers = await prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { transactions: { select: { type: true, amount: true } } },
    });
    return customers.map((c: typeof customers[number]) => {
      let credit = 0;
      let payment = 0;
      for (const t of c.transactions) {
        const amt = toMoney(t.amount);
        if (t.type === "CREDIT") credit = toMoney(credit + amt);
        else payment = toMoney(payment + amt);
      }
      const { transactions, ...rest } = c;
      return { ...rest, totalCredit: credit, totalPayment: payment, outstandingBalance: toMoney(credit - payment) };
    });
  },

  async getById(shopId: string, id: string) {
    const customer = await prisma.customer.findFirst({
      where: { id, shopId },
      include: {
        transactions: { orderBy: { createdAt: "desc" }, take: 50 },
        sales: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, invoiceNumber: true, netAmount: true, paidAmount: true, dueAmount: true, status: true, createdAt: true } },
      },
    });
    if (!customer) throw new AppError("Customer not found", 404);
    let credit = 0;
    let payment = 0;
    for (const t of customer.transactions) {
      const amt = toMoney(t.amount);
      if (t.type === "CREDIT") credit = toMoney(credit + amt);
      else payment = toMoney(payment + amt);
    }
    return { ...customer, totalCredit: credit, totalPayment: payment, outstandingBalance: toMoney(credit - payment) };
  },

  async update(shopId: string, id: string, data: Partial<{ name: string; phone: string; email: string | null; address: string | null; notes: string | null }>) {
    const existing = await prisma.customer.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Customer not found", 404);
    return prisma.customer.update({ where: { id }, data });
  },

  async remove(shopId: string, id: string) {
    const existing = await prisma.customer.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Customer not found", 404);
    await prisma.customer.delete({ where: { id } });
    return { id };
  },
};
