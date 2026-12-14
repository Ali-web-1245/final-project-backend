import jwt, { Secret, SignOptions } from "jsonwebtoken";
import bcrypt from "bcrypt";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

const signToken = (userId: string, email: string) => {
  const options: SignOptions = { expiresIn: env.jwtExpiresIn as any };
  return jwt.sign({ userId, email }, env.jwtSecret as Secret, options);
};

export const authService = {
  async register(data: { name: string; email: string; phone?: string; password: string }) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new AppError("Email already registered", 409);
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, phone: data.phone, passwordHash },
      select: { id: true, name: true, email: true, phone: true, createdAt: true },
    });
    const token = signToken(user.id, user.email);
    return { user, token };
  },

  async login(data: { email: string; password: string }) {
    const user = await prisma.user.findUnique({ where: { email: data.email }, include: { shop: { select: { id: true, shopName: true } } } });
    if (!user) throw new AppError("Invalid email or password", 401);
    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new AppError("Invalid email or password", 401);
    const token = signToken(user.id, user.email);
    return {
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, shop: user.shop },
      token,
    };
  },

  async me(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, email: true, phone: true, createdAt: true,
        shop: { select: { id: true, shopName: true, ownerName: true, phone: true, businessType: true, address: true, createdAt: true } },
      },
    });
    if (!user) throw new AppError("User not found", 404);
    return user;
  },
};
