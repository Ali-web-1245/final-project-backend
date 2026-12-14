import { Response, NextFunction } from "express";
import { productService } from "../services/product.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const productController = {
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { return created(res, await productService.create(req.user!.shopId!, req.body), "Product created"); }
    catch (e) { next(e); }
  },
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const search = req.query.search as string | undefined;
      const lowStock = req.query.lowStock === "true";
      return ok(res, await productService.list(req.user!.shopId!, { search, lowStock }));
    } catch (e) { next(e); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await productService.getById(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await productService.update(req.user!.shopId!, req.params.id, req.body), "Product updated"); }
    catch (e) { next(e); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await productService.remove(req.user!.shopId!, req.params.id), "Product deleted"); }
    catch (e) { next(e); }
  },
};
