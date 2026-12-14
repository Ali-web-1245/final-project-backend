import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";

export const shopService = {
  async create(userId: string, data: { shopName: string; ownerName: string; phone: string; businessType: string; address?: string }) {
    const existing = await prisma.shop.findUnique({ where: { userId } });
    if (existing) throw new AppError("Shop profile already exists for this user", 409);
    return prisma.shop.create({ data: { ...data, userId } });
  },

  async getMine(userId: string) {
    const shop = await prisma.shop.findUnique({ where: { userId } });
    if (!shop) throw new AppError("Shop profile not found", 404);
    return shop;
  },

  async update(userId: string, data: Partial<{ shopName: string; ownerName: string; phone: string; businessType: string; address: string | null }>) {
    const shop = await prisma.shop.findUnique({ where: { userId } });
    if (!shop) throw new AppError("Shop profile not found", 404);
    return prisma.shop.update({ where: { id: shop.id }, data });
  },
};
