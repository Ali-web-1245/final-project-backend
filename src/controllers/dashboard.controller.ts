import { Response, NextFunction } from "express";
import { dashboardService } from "../services/dashboard.service";
import { ok } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const dashboardController = {
  async overview(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await dashboardService.overview(req.user!.shopId!)); }
    catch (e) { next(e); }
  },
};
