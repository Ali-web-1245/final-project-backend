import { Response, NextFunction } from "express";
import { saleService } from "../services/sale.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const saleController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await saleService.create(req.user!.shopId!, req.body), "Sale created"); }
    catch (e) { next(e); }
  },
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await saleService.list(req.user!.shopId!)); }
    catch (e) { next(e); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await saleService.getById(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },
  async summary(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await saleService.summary(req.user!.shopId!)); }
    catch (e) { next(e); }
  },
  async recordPayment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await saleService.recordPayment(req.user!.shopId!, req.params.id, req.body);
      return ok(res, result, result.idempotent ? "Payment already recorded (idempotent)" : "Payment recorded");
    } catch (e) { next(e); }
  },
};
