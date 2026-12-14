import { Response, NextFunction } from "express";
import { shopService } from "../services/shop.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const shopController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await shopService.create(req.user!.id, req.body), "Shop created"); }
    catch (e) { next(e); }
  },
  async getMine(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await shopService.getMine(req.user!.id)); }
    catch (e) { next(e); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await shopService.update(req.user!.id, req.body), "Shop updated"); }
    catch (e) { next(e); }
  },
};
