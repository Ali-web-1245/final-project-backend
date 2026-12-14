import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";

export interface AuthRequest extends Request {
  user?: { id: string; email: string; shopId: string | null };
}

export const auth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new AppError("Authentication required", 401);
    }
    const token = header.slice(7);
    const payload = jwt.verify(token, env.jwtSecret) as { userId: string; email: string };
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, shop: { select: { id: true } } },
    });
    if (!user) throw new AppError("Invalid or expired token", 401);
    req.user = { id: user.id, email: user.email, shopId: user.shop?.id ?? null };
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError("Invalid or expired token", 401));
  }
};

export const requireShop = (req: AuthRequest, _res: Response, next: NextFunction) => {
  if (!req.user?.shopId) return next(new AppError("Shop profile required. Please create your shop first.", 400));
  next();
};
