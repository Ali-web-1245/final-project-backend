import { Response, NextFunction } from "express";
import { authService } from "../services/auth.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const authController = {
  async register(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(req.body);
      return created(res, result, "Registration successful");
    } catch (e) { next(e); }
  },
  async login(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body);
      return ok(res, result, "Login successful");
    } catch (e) { next(e); }
  },
  async me(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.me(req.user!.id);
      return ok(res, result);
    } catch (e) { next(e); }
  },
  async logout(_req: AuthRequest, res: Response) {
    // JWT is stateless; client discards token. Endpoint provided for API completeness.
    return ok(res, null, "Logged out");
  },
};
