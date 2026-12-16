import { prisma } from "../config/prisma";
import { toMoney } from "../utils/money";

export const dashboardService = {
  async overview(shopId: string) {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 6); startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      todaySales, todayExpenses, totalCustomers, totalTransactions,
      creditAgg, paymentAgg, recentTransactions, weeklySales, monthlySales, recentSales,
      todayPayments, monthPayments
    ] = await Promise.all([
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfDay } }, _sum: { netAmount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: startOfDay } }, _sum: { amount: true }, _count: true }),
      prisma.customer.count({ where: { shopId } }),
      prisma.transaction.count({ where: { shopId } }),
      prisma.transaction.aggregate({ where: { shopId, type: "CREDIT" }, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { shopId, type: "PAYMENT" }, _sum: { amount: true } }),
      prisma.transaction.findMany({
        where: { shopId },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { customer: { select: { id: true, name: true } } },
      }),
      prisma.sale.findMany({
        where: { shopId, status: "COMPLETED", createdAt: { gte: startOfWeek } },
        select: { createdAt: true, netAmount: true },
      }),
      prisma.sale.findMany({
        where: { shopId, status: "COMPLETED", createdAt: { gte: startOfMonth } },
        select: { createdAt: true, netAmount: true },
      }),
      prisma.sale.findMany({ where: { shopId }, orderBy: { createdAt: "desc" }, take: 5, include: { customer: { select: { id: true, name: true } } } }),
      prisma.payment.aggregate({ where: { shopId, paidAt: { gte: startOfDay } }, _sum: { amount: true }, _count: true }),
      prisma.payment.aggregate({ where: { shopId, paidAt: { gte: startOfMonth } }, _sum: { amount: true }, _count: true }),
    ]);

    const totalCredit = toMoney(creditAgg._sum.amount as any ?? 0);
    const totalPayments = toMoney(paymentAgg._sum.amount as any ?? 0);

    // Build 7-day series
    const dayMap = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, 0);
    }
    for (const s of weeklySales) {
      const key = s.createdAt.toISOString().slice(0, 10);
      if (dayMap.has(key)) dayMap.set(key, toMoney((dayMap.get(key) || 0) + toMoney(s.netAmount as any)));
    }
    const weeklySeries = Array.from(dayMap.entries()).map(([date, total]) => ({ date, total }));

    // Monthly by day
    const monthMap = new Map<string, number>();
    for (const s of monthlySales) {
      const key = s.createdAt.toISOString().slice(0, 10);
      monthMap.set(key, toMoney((monthMap.get(key) || 0) + toMoney(s.netAmount as any)));
    }
    const monthlySeries = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([date, total]) => ({ date, total }));

    return {
      today: {
        salesTotal: toMoney(todaySales._sum.netAmount as any ?? 0),
        salesCount: todaySales._count,
        paymentsReceived: toMoney(todayPayments._sum.amount as any ?? 0),
        paymentsCount: todayPayments._count,
        expensesTotal: toMoney(todayExpenses._sum.amount as any ?? 0),
        expensesCount: todayExpenses._count,
        net: toMoney(toMoney(todaySales._sum.netAmount as any ?? 0) - toMoney(todayExpenses._sum.amount as any ?? 0)),
      },
      month: {
        paymentsReceived: toMoney(monthPayments._sum.amount as any ?? 0),
        paymentsCount: monthPayments._count,
      },
      totals: {
        customers: totalCustomers,
        transactions: totalTransactions,
        outstandingCredit: toMoney(totalCredit - totalPayments),
        totalCredit,
        totalPayments,
      },
      recentTransactions,
      recentSales,
      weeklySales: weeklySeries,
      monthlySales: monthlySeries,
    };
  },
};
