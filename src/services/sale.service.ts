import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal, toMoney } from "../utils/money";
import { Prisma } from "@prisma/client";

type SaleItemInput = { productId?: string | null; name: string; quantity: number; unitPrice: number };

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
        include: { items: true, customer: { select: { id: true, name: true, phone: true } } },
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
      }

      return sale;
    });
  },

  async list(shopId: string) {
    return prisma.sale.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      include: { customer: { select: { id: true, name: true } }, items: true },
    });
  },

  async getById(shopId: string, id: string) {
    const sale = await prisma.sale.findFirst({
      where: { id, shopId },
      include: { customer: { select: { id: true, name: true, phone: true } }, items: true },
    });
    if (!sale) throw new AppError("Sale not found", 404);
    return sale;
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
