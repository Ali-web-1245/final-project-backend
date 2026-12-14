import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal } from "../utils/money";

export const productService = {
  async create(shopId: string, data: any) {
    if (data.categoryId) {
      const cat = await prisma.category.findFirst({ where: { id: data.categoryId, shopId } });
      if (!cat) throw new AppError("Category not found for this shop", 404);
    }
    return prisma.product.create({
      data: {
        shopId,
        name: data.name,
        sku: data.sku ?? null,
        price: decimal(data.price),
        costPrice: data.costPrice != null ? decimal(data.costPrice) : null,
        quantity: data.quantity ?? 0,
        lowStockThreshold: data.lowStockThreshold ?? 5,
        unit: data.unit ?? null,
        categoryId: data.categoryId ?? null,
      },
    });
  },

  async list(shopId: string, opts: { search?: string; lowStock?: boolean }) {
    const where: any = { shopId };
    if (opts.search) {
      where.OR = [
        { name: { contains: opts.search, mode: "insensitive" } },
        { sku: { contains: opts.search, mode: "insensitive" } },
      ];
    }
    const products = await prisma.product.findMany({ where, orderBy: { createdAt: "desc" }, include: { category: { select: { id: true, name: true } } } });
    if (opts.lowStock) return products.filter((p: (typeof products)[number]) => p.quantity <= p.lowStockThreshold);
    return products;
  },

  async getById(shopId: string, id: string) {
    const p = await prisma.product.findFirst({ where: { id, shopId }, include: { category: true } });
    if (!p) throw new AppError("Product not found", 404);
    return p;
  },

  async update(shopId: string, id: string, data: any) {
    const existing = await prisma.product.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Product not found", 404);
    if (data.categoryId) {
      const cat = await prisma.category.findFirst({ where: { id: data.categoryId, shopId } });
      if (!cat) throw new AppError("Category not found for this shop", 404);
    }
    return prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.sku !== undefined ? { sku: data.sku } : {}),
        ...(data.price !== undefined ? { price: decimal(data.price) } : {}),
        ...(data.costPrice !== undefined ? { costPrice: data.costPrice == null ? null : decimal(data.costPrice) } : {}),
        ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
        ...(data.lowStockThreshold !== undefined ? { lowStockThreshold: data.lowStockThreshold } : {}),
        ...(data.unit !== undefined ? { unit: data.unit } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      },
    });
  },

  async remove(shopId: string, id: string) {
    const existing = await prisma.product.findFirst({ where: { id, shopId } });
    if (!existing) throw new AppError("Product not found", 404);
    await prisma.product.delete({ where: { id } });
    return { id };
  },
};
