import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal, toMoney } from "../utils/money";

type TxType = "CREDIT" | "PAYMENT";

export const ledgerService = {
  async create(shopId: string, data: { customerId: string; type: TxType; amount: number; note?: string | null; reference?: string | null }) {
    const customer = await prisma.customer.findFirst({ where: { id: data.customerId, shopId } });
    if (!customer) throw new AppError("Customer not found for this shop", 404);
    if (data.amount <= 0) throw new AppError("Amount must be greater than zero", 400);

    return prisma.transaction.create({
      data: {
        shopId,
        customerId: data.customerId,
        type: data.type,
        amount: decimal(data.amount),
        note: data.note ?? null,
        reference: data.reference ?? null,
      },
      include: { customer: { select: { id: true, name: true, phone: true } } },
    });
  },

  async listByCustomer(shopId: string, customerId: string) {
    const customer = await prisma.customer.findFirst({ where: { id: customerId, shopId } });
    if (!customer) throw new AppError("Customer not found for this shop", 404);

    const transactions = await prisma.transaction.findMany({
      where: { shopId, customerId },
      orderBy: { createdAt: "desc" },
    });

    let totalCredit = 0;
    let totalPayment = 0;
    for (const t of transactions) {
      const amt = toMoney(t.amount);
      if (t.type === "CREDIT") totalCredit = toMoney(totalCredit + amt);
      else totalPayment = toMoney(totalPayment + amt);
    }

    return {
      customer: { id: customer.id, name: customer.name, phone: customer.phone },
      summary: {
        totalCredit,
        totalPayment,
        outstandingBalance: toMoney(totalCredit - totalPayment),
      },
      transactions,
    };
  },

  async listShopTransactions(shopId: string, limit = 50) {
    return prisma.transaction.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 200),
      include: { customer: { select: { id: true, name: true, phone: true } } },
    });
  },
};
