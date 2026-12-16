import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal, toMoney } from "../utils/money";
import { Prisma } from "@prisma/client";

type SaleItemInput = { productId?: string | null; name: string; quantity: number; unitPrice: number };
type PaymentMethodInput = "CASH" | "BANK" | "CARD" | "MOBILE" | "OTHER";

const paymentStatusFor = (netAmount: number, paidAmount: number) => {
  if (paidAmount <= 0) return "UNPAID" as const;
  if (paidAmount + 0.0001 >= netAmount) return "PAID" as const;
  return "PARTIAL" as const;
};

const normalizeMethod = (method?: string): PaymentMethodInput => {
  const m = (method || "CASH").toUpperCase();
  if (m === "CASH" || m === "BANK" || m === "CARD" || m === "MOBILE" || m === "OTHER") return m;
  throw new AppError("Invalid payment method", 400);
};

export const saleService = {
  async create(shopId: string, data: { customerId?: string | null; items: SaleItemInput[]; discount?: number; paidAmount?: number; note?: string | null }) {
    if (data.customerId) {
      const c = await prisma.customer.findFirst({ where: { id: data.customerId, shopId } });
      if (!c) throw new AppError("Customer not found for this shop", 404);
    }

    // Validate products belong to shop if provided
    const productIds = data.items.map((i) => i.productId).filter((x): x is string => !!x);
    if (productIds.length > 0) {
      const count = await prisma.product.count({ where: { id: { in: productIds }, shopId } });
      if (count !== new Set(productIds).size) throw new AppError("One or more products are invalid for this shop", 400);
    }

    const items = data.items.map((i) => {
      const total = toMoney(i.quantity * i.unitPrice);
      return { ...i, total };
    });
    const totalAmount = toMoney(items.reduce((s, i) => s + i.total, 0));
    const discount = toMoney(data.discount ?? 0);
    if (discount > totalAmount) throw new AppError("Discount cannot exceed total amount", 400);
    const netAmount = toMoney(totalAmount - discount);
    const paidAmount = toMoney(data.paidAmount ?? 0);
    if (paidAmount > netAmount) throw new AppError("Paid amount cannot exceed net amount", 400);
    const dueAmount = toMoney(netAmount - paidAmount);

    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // decrement stock for linked products
      for (const item of items) {
        if (item.productId) {
          const p = await tx.product.findFirst({ where: { id: item.productId, shopId } });
          if (!p) throw new AppError("Product not found for this shop", 404);
          if (p.quantity < item.quantity) throw new AppError(`Insufficient stock for ${p.name}`, 400);
          await tx.product.update({ where: { id: p.id }, data: { quantity: { decrement: item.quantity } } });
        }
      }

      const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;
      const sale = await tx.sale.create({
        data: {
          shopId,
          customerId: data.customerId ?? null,
          invoiceNumber,
          totalAmount: decimal(totalAmount),
          discount: decimal(discount),
          netAmount: decimal(netAmount),
          paidAmount: decimal(paidAmount),
          dueAmount: decimal(dueAmount),
          paymentStatus: paymentStatusFor(netAmount, paidAmount),
          note: data.note ?? null,
          items: {
            create: items.map((i) => ({
              productId: i.productId ?? null,
              name: i.name,
              quantity: i.quantity,
              unitPrice: decimal(i.unitPrice),
              total: decimal(i.total),
            })),
          },
        },
        include: { items: true, customer: { select: { id: true, name: true, phone: true } }, payments: true },
      });

      // Keep ledger consistent for customer-linked sales:
      // record full sale as CREDIT and any paid amount as PAYMENT (outstanding = net - paid).
      if (data.customerId) {
        await tx.transaction.create({
          data: {
            shopId,
            customerId: data.customerId,
            type: "CREDIT",
            amount: decimal(netAmount),
            note: `Sale ${invoiceNumber}`,
            reference: sale.id,
          },
        });
        if (paidAmount > 0) {
          await tx.payment.create({
            data: {
              shopId,
              saleId: sale.id,
              customerId: data.customerId,
              amount: decimal(paidAmount),
              method: "CASH",
              note: `Initial payment for sale ${invoiceNumber}`,
              reference: sale.id,
              paidAt: new Date(),
            },
          });
          await tx.transaction.create({
            data: {
              shopId,
              customerId: data.customerId,
              type: "PAYMENT",
              amount: decimal(paidAmount),
              note: `Payment for sale ${invoiceNumber}`,
              reference: sale.id,
            },
          });
        }
      } else if (paidAmount > 0) {
        // walk-in sale: record payment record for audit (no ledger without customer)
        await tx.payment.create({
          data: {
            shopId,
            saleId: sale.id,
            customerId: null,
            amount: decimal(paidAmount),
            method: "CASH",
            note: `Initial payment for sale ${invoiceNumber}`,
            reference: sale.id,
            paidAt: new Date(),
          },
        });
      }

      return sale;
    });
  },

  async list(shopId: string) {
    return prisma.sale.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true } },
        items: true,
        payments: { orderBy: { paidAt: "desc" } },
      },
    });
  },

  async getById(shopId: string, id: string) {
    const sale = await prisma.sale.findFirst({
      where: { id, shopId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        items: true,
        payments: { orderBy: { paidAt: "desc" } },
      },
    });
    if (!sale) throw new AppError("Sale not found", 404);
    return sale;
  },

  async recordPayment(shopId: string, saleId: string, data: { amount: number; method?: string; note?: string | null; paidAt?: string; idempotencyKey?: string | null }) {
    const amount = toMoney(data.amount);
    if (!(amount > 0)) throw new AppError("Payment amount must be greater than zero", 400);
    const method = normalizeMethod(data.method);
    const paidAt = data.paidAt ? new Date(data.paidAt) : new Date();
    if (Number.isNaN(paidAt.getTime())) throw new AppError("Invalid payment date", 400);
    const idempotencyKey = data.idempotencyKey?.trim() || null;

    try {
      return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        if (idempotencyKey) {
          const existing = await tx.payment.findFirst({
            where: { shopId, idempotencyKey },
            include: { sale: { select: { id: true, invoiceNumber: true, paymentStatus: true, paidAmount: true, dueAmount: true, netAmount: true } } },
          });
          if (existing) {
            if (existing.saleId !== saleId) throw new AppError("Idempotency key already used for a different sale", 409);
            const sale = await tx.sale.findFirst({
              where: { id: saleId, shopId },
              include: { customer: { select: { id: true, name: true, phone: true } }, items: true, payments: { orderBy: { paidAt: "desc" } } },
            });
            return { sale, payment: existing, idempotent: true };
          }
        }

      // lock-like guard: re-read inside transaction
      const sale = await tx.sale.findFirst({ where: { id: saleId, shopId } });
      if (!sale) throw new AppError("Sale not found", 404);
      if (sale.status !== "COMPLETED") throw new AppError("Cannot record payment for a cancelled sale", 400);

      if (!idempotencyKey) {
        const recentDuplicate = await tx.payment.findFirst({
          where: {
            shopId,
            saleId,
            amount: decimal(amount),
            method,
            note: data.note ?? null,
            createdAt: { gte: new Date(Date.now() - 30_000) },
          },
          select: { id: true },
        });
        if (recentDuplicate) throw new AppError("Duplicate payment detected. Please wait or provide an idempotencyKey.", 409);
      }

        const due = toMoney(sale.dueAmount);
        const net = toMoney(sale.netAmount);
        const paid = toMoney(sale.paidAmount);
        if (due <= 0) throw new AppError("Sale is already fully paid", 400);
        if (amount - due > 0.0001) throw new AppError(`Payment exceeds due amount (${due.toFixed(2)})`, 400);

        const newPaid = toMoney(paid + amount);
        const newDue = toMoney(Math.max(0, net - newPaid));
        const newStatus = paymentStatusFor(net, newPaid);

        const payment = await tx.payment.create({
          data: {
            shopId,
            saleId: sale.id,
            customerId: sale.customerId,
            amount: decimal(amount),
            method,
            note: data.note ?? null,
            reference: sale.invoiceNumber,
            idempotencyKey,
            paidAt,
          },
        });

        // Ledger: record PAYMENT only (CREDIT was recorded at sale creation for netAmount)
        if (sale.customerId) {
          await tx.transaction.create({
            data: {
              shopId,
              customerId: sale.customerId,
              type: "PAYMENT",
              amount: decimal(amount),
              note: data.note?.trim() || `Payment for sale ${sale.invoiceNumber}`,
              reference: sale.id,
            },
          });
        }

        const updated = await tx.sale.update({
          where: { id: sale.id },
          data: {
            paidAmount: decimal(newPaid),
            dueAmount: decimal(newDue),
            paymentStatus: newStatus,
          },
          include: {
            customer: { select: { id: true, name: true, phone: true } },
            items: true,
            payments: { orderBy: { paidAt: "desc" } },
          },
        });

        return { sale: updated, payment, idempotent: false };
      });
    } catch (err: any) {
      // Unique idempotency key race: return existing payment as idempotent success
      if (err?.code === "P2002" && idempotencyKey) {
        const existing = await prisma.payment.findFirst({
          where: { shopId, idempotencyKey },
        });
        if (existing) {
          if (existing.saleId !== saleId) throw new AppError("Idempotency key already used for a different sale", 409);
          const sale = await prisma.sale.findFirst({
            where: { id: saleId, shopId },
            include: { customer: { select: { id: true, name: true, phone: true } }, items: true, payments: { orderBy: { paidAt: "desc" } } },
          });
          return { sale, payment: existing, idempotent: true };
        }
      }
      throw err;
    }
  },

  async summary(shopId: string) {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 6); startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [daily, weekly, monthly] = await Promise.all([
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfDay } }, _sum: { netAmount: true }, _count: true }),
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfWeek } }, _sum: { netAmount: true }, _count: true }),
      prisma.sale.aggregate({ where: { shopId, status: "COMPLETED", createdAt: { gte: startOfMonth } }, _sum: { netAmount: true }, _count: true }),
    ]);

    return {
      daily: { total: toMoney(daily._sum.netAmount ?? 0), count: daily._count },
      weekly: { total: toMoney(weekly._sum.netAmount ?? 0), count: weekly._count },
      monthly: { total: toMoney(monthly._sum.netAmount ?? 0), count: monthly._count },
    };
  },
};
