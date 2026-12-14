import { Response, NextFunction } from "express";
import { ledgerService } from "../services/ledger.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const ledgerController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await ledgerService.create(req.user!.shopId!, req.body), "Transaction recorded"); }
    catch (e) { next(e); }
  },
  async listByCustomer(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await ledgerService.listByCustomer(req.user!.shopId!, req.params.customerId)); }
    catch (e) { next(e); }
  },
  async listShopTransactions(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      return ok(res, await ledgerService.listShopTransactions(req.user!.shopId!, limit));
    } catch (e) { next(e); }
  },
};
