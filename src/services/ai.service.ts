import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { toMoney } from "../utils/money";

/**
 * AI service layer (modular).
 * - No hardcoded business answers.
 * - Uses only authorized shop data.
 * - Ready to connect to an external provider via env (AI_PROVIDER/AI_API_KEY/AI_MODEL).
 * - Does not send private customer PII unnecessarily; insights use aggregates.
 */
export const aiService = {
  status() {
    return {
      enabled: Boolean(env.aiProvider && env.aiApiKey),
      provider: env.aiProvider || null,
      model: env.aiModel || null,
      message: env.aiProvider
        ? "AI provider configured. External calls can be enabled in this service."
        : "AI provider not configured. Set AI_PROVIDER, AI_API_KEY, AI_MODEL in .env to enable.",
    };
  },

  async generateInsights(shopId: string, prompt?: string) {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0,0,0,0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [salesToday, expensesToday, monthSales, monthExpenses, creditAgg, paymentAgg, customerCount] = await Promise.all([
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfDay } }, _sum: { netAmount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: startOfDay } }, _sum: { amount: true }, _count: true }),
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfMonth } }, _sum: { netAmount: true }, _count: true }),
      prisma.expense.aggregate({ where: { shopId, expenseDate: { gte: startOfMonth } }, _sum: { amount: true }, _count: true }),
      prisma.transaction.aggregate({ where: { shopId, type: "CREDIT" }, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { shopId, type: "PAYMENT" }, _sum: { amount: true } }),
      prisma.customer.count({ where: { shopId } }),
    ]);

    const summary = {
      today: {
        sales: toMoney(salesToday._sum.netAmount as any ?? 0),
        salesCount: salesToday._count,
        expenses: toMoney(expensesToday._sum.amount as any ?? 0),
        net: toMoney(toMoney(salesToday._sum.netAmount as any ?? 0) - toMoney(expensesToday._sum.amount as any ?? 0)),
      },
      month: {
        sales: toMoney(monthSales._sum.netAmount as any ?? 0),
        expenses: toMoney(monthExpenses._sum.amount as any ?? 0),
        net: toMoney(toMoney(monthSales._sum.netAmount as any ?? 0) - toMoney(monthExpenses._sum.amount as any ?? 0)),
      },
      outstandingCredit: toMoney(toMoney(creditAgg._sum.amount as any ?? 0) - toMoney(paymentAgg._sum.amount as any ?? 0)),
      customerCount,
    };

    // If no provider configured, return a deterministic, data-grounded summary (not hardcoded business facts).
    const insights: string[] = [];
    insights.push(`Today: sales Rs ${summary.today.sales.toFixed(2)} (${summary.today.salesCount} bills), expenses Rs ${summary.today.expenses.toFixed(2)}, net Rs ${summary.today.net.toFixed(2)}.`);
    insights.push(`This month: sales Rs ${summary.month.sales.toFixed(2)}, expenses Rs ${summary.month.expenses.toFixed(2)}, net Rs ${summary.month.net.toFixed(2)}.`);
    insights.push(`Outstanding customer credit: Rs ${summary.outstandingCredit.toFixed(2)} across ${summary.customerCount} customers.`);
    if (summary.month.expenses > summary.month.sales && summary.month.sales > 0) {
      insights.push("Warning: monthly expenses are higher than monthly sales.");
    } else if (summary.month.sales > 0) {
      insights.push("Monthly sales are covering monthly expenses.");
    } else {
      insights.push("No sales recorded this month yet.");
    }

    return {
      providerConfigured: Boolean(env.aiProvider && env.aiApiKey),
      prompt: prompt || null,
      summary,
      insights,
      note: "Connect an AI provider via env to generate richer natural-language insights. This endpoint only uses shop-level aggregates.",
    };
  },
};
