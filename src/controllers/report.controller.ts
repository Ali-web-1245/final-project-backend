import { Response, NextFunction } from "express";
import { reportService } from "../services/report.service";
import { ok } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const reportController = {
  async daily(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await reportService.daily(req.user!.shopId!, req.query.date as string | undefined)); }
    catch (e) { next(e); }
  },
  async weekly(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await reportService.weekly(req.user!.shopId!, req.query.date as string | undefined)); }
    catch (e) { next(e); }
  },
  async monthly(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await reportService.monthly(req.user!.shopId!, req.query.month as string | undefined)); }
    catch (e) { next(e); }
  },
  async outstanding(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await reportService.outstanding(req.user!.shopId!)); }
    catch (e) { next(e); }
  },
};
