import { prisma } from "../config/prisma";
import { toMoney } from "../utils/money";

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }

export const reportService = {
  async daily(shopId: string, dateStr?: string) {
    const base = dateStr ? new Date(dateStr) : new Date();
    const start = startOfDay(base);
    const end = new Date(start); end.setDate(end.getDate() + 1);

    const [sales, expenses, credits, payments, receivedPayments] = await Promise.all([
      prisma.sale.findMany({ where: { shopId, status: "COMPLETED", createdAt: { gte: start, lt: end } }, include: { customer: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } }),
      prisma.expense.findMany({ where: { shopId, expenseDate: { gte: start, lt: end } }, orderBy: { expenseDate: "desc" } }),
      prisma.transaction.aggregate({ where: { shopId, type: "CREDIT", createdAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.transaction.aggregate({ where: { shopId, type: "PAYMENT", createdAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.payment.findMany({ where: { shopId, paidAt: { gte: start, lt: end } }, include: { customer: { select: { id: true, name: true } }, sale: { select: { id: true, invoiceNumber: true } } }, orderBy: { paidAt: "desc" } }),
    ]);

    const salesTotal = toMoney(sales.reduce((s: number, x: (typeof sales)[number]) => s + toMoney(x.netAmount), 0));
    const expensesTotal = toMoney(expenses.reduce((s: number, x: (typeof expenses)[number]) => s + toMoney(x.amount), 0));
    const paymentsReceivedTotal = toMoney(receivedPayments.reduce((s: number, x: (typeof receivedPayments)[number]) => s + toMoney(x.amount), 0));
    return {
      period: { type: "daily", date: start.toISOString().slice(0, 10) },
      sales: { total: salesTotal, count: sales.length, items: sales },
      paymentsReceived: { total: paymentsReceivedTotal, count: receivedPayments.length, items: receivedPayments },
      expenses: { total: expensesTotal, count: expenses.length, items: expenses },
      ledger: { creditTotal: toMoney(credits._sum.amount ?? 0), creditCount: credits._count, paymentTotal: toMoney(payments._sum.amount ?? 0), paymentCount: payments._count },
      net: toMoney(salesTotal - expensesTotal),
    };
  },

  async weekly(shopId: string, dateStr?: string) {
    const base = dateStr ? new Date(dateStr) : new Date();
    const end = new Date(startOfDay(base)); end.setDate(end.getDate() + 1);
    const start = new Date(end); start.setDate(start.getDate() - 7);

    const [salesAgg, expenseAgg, creditAgg, paymentAgg, receivedAgg] = await Promise.all([
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: start, lt: end } }, _sum: { netAmount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.transaction.aggregate({ where: { shopId, type: "CREDIT", createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { shopId, type: "PAYMENT", createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      prisma.payment.aggregate({ where: { shopId, paidAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
    ]);
    const salesTotal = toMoney(salesAgg._sum.netAmount ?? 0);
    const expensesTotal = toMoney(expenseAgg._sum.amount ?? 0);
    return {
      period: { type: "weekly", from: start.toISOString().slice(0,10), to: new Date(end.getTime()-1).toISOString().slice(0,10) },
      sales: { total: salesTotal, count: salesAgg._count },
      paymentsReceived: { total: toMoney(receivedAgg._sum.amount ?? 0), count: receivedAgg._count },
      expenses: { total: expensesTotal, count: expenseAgg._count },
      ledger: { creditTotal: toMoney(creditAgg._sum.amount ?? 0), paymentTotal: toMoney(paymentAgg._sum.amount ?? 0) },
      net: toMoney(salesTotal - expensesTotal),
    };
  },

  async monthly(shopId: string, month?: string) {
    // month format YYYY-MM
    const base = month ? new Date(`${month}-01T00:00:00Z`) : new Date();
    const start = startOfMonth(base);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);

    const [salesAgg, expenseAgg, creditAgg, paymentAgg, topExpenses, receivedAgg] = await Promise.all([
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: start, lt: end } }, _sum: { netAmount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.transaction.aggregate({ where: { shopId, type: "CREDIT", createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { shopId, type: "PAYMENT", createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      prisma.expense.groupBy({ by: ["category"], where: { shopId, expenseDate: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.payment.aggregate({ where: { shopId, paidAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
    ]);
    const salesTotal = toMoney(salesAgg._sum.netAmount ?? 0);
    const expensesTotal = toMoney(expenseAgg._sum.amount ?? 0);
    return {
      period: { type: "monthly", month: `${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,"0")}` },
      sales: { total: salesTotal, count: salesAgg._count },
      paymentsReceived: { total: toMoney(receivedAgg._sum.amount ?? 0), count: receivedAgg._count },
      expenses: { total: expensesTotal, count: expenseAgg._count, byCategory: topExpenses.map((e: (typeof topExpenses)[number]) => ({ category: e.category, total: toMoney(e._sum.amount ?? 0), count: e._count })) },
      ledger: { creditTotal: toMoney(creditAgg._sum.amount ?? 0), paymentTotal: toMoney(paymentAgg._sum.amount ?? 0) },
      net: toMoney(salesTotal - expensesTotal),
    };
  },

  async outstanding(shopId: string) {
    const customers = await prisma.customer.findMany({
      where: { shopId },
      select: { id: true, name: true, phone: true, transactions: { select: { type: true, amount: true } } },
    });
    const rows = customers.map((c: (typeof customers)[number]) => {
      let credit = 0, payment = 0;
      for (const t of c.transactions) {
        const amt = toMoney(t.amount);
        if (t.type === "CREDIT") credit = toMoney(credit + amt); else payment = toMoney(payment + amt);
      }
      return { id: c.id, name: c.name, phone: c.phone, totalCredit: credit, totalPayment: payment, outstandingBalance: toMoney(credit - payment) };
    }).filter((r: { outstandingBalance: number }) => r.outstandingBalance > 0).sort((a: { outstandingBalance: number }, b: { outstandingBalance: number }) => b.outstandingBalance - a.outstandingBalance);

    const totalOutstanding = toMoney(rows.reduce((s: number, r: { outstandingBalance: number }) => s + r.outstandingBalance, 0));
    return { totalOutstanding, count: rows.length, customers: rows };
  },
};
