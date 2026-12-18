import { Response, NextFunction } from "express";
import { paymentRequestService } from "../services/paymentRequest.service";
import { ok, created } from "../utils/response";
import { AuthRequest } from "../middleware/auth";

export const paymentRequestController = {
  async createForSale(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await paymentRequestService.createForSale(req.user!.shopId!, req.params.id, req.body);
      return created(res, data, "Payment link created");
    } catch (e) { next(e); }
  },
  async listForSale(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await paymentRequestService.listForSale(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { return ok(res, await paymentRequestService.getById(req.user!.shopId!, req.params.id)); }
    catch (e) { next(e); }
  },

  async safepayWebhook(req: any, res: Response, next: NextFunction) {
    try {
      const sig = (req.headers["x-sfpy-signature"] as string | undefined) || (req.headers["X-SFPY-SIGNATURE"] as any);
      const rawBody: Buffer = req.rawBody || Buffer.from(JSON.stringify(req.body ?? {}));
      const result = await paymentRequestService.handleSafepayWebhook(req.body, rawBody, sig);
      // Always 200 for acknowledged/ignored/idempotent events to stop retries.
      return res.status(200).json({ success: true, data: result });
    } catch (e: any) {
      // For signature/auth errors respond 401; for not found 404; others 400/409/500 as AppError sets.
      // But returning 2xx on processing errors can hide issues; use proper codes so Safepay may retry when appropriate.
      next(e);
    }
  },
};
