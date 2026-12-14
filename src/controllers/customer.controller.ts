import { Response, NextFunction } from "express";
import { customerService } from "../services/customer.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const customerController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await customerService.create(req.user!.shopId!, req.body), "Customer created"); }
    catch (e) { next(e); }
  },
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await customerService.list(req.user!.shopId!, req.query.search as string | undefined)); }
    catch (e) { next(e); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await customerService.getById(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await customerService.update(req.user!.shopId!, req.params.id, req.body), "Customer updated"); }
    catch (e) { next(e); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await customerService.remove(req.user!.shopId!, req.params.id), "Customer deleted"); }
    catch (e) { next(e); }
  },
};
