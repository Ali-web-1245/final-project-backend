import { Response, NextFunction } from "express";
import { expenseService } from "../services/expense.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const expenseController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await expenseService.create(req.user!.shopId!, req.body), "Expense added"); }
    catch (e) { next(e); }
  },
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await expenseService.list(req.user!.shopId!, req.query.category as string | undefined)); }
    catch (e) { next(e); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await expenseService.getById(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await expenseService.update(req.user!.shopId!, req.params.id, req.body), "Expense updated"); }
    catch (e) { next(e); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await expenseService.remove(req.user!.shopId!, req.params.id), "Expense deleted"); }
    catch (e) { next(e); }
  },
  async summary(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await expenseService.summary(req.user!.shopId!)); }
    catch (e) { next(e); }
  },
};
