import { Router } from "express";
import { ok } from "../utils/response";
import { auth, requireShop } from "../middleware/auth";
import { AuthRequest } from "../middleware/auth";
import { Response, NextFunction } from "express";
import { aiService } from "../services/ai.service";

const router = Router();
router.use(auth, requireShop);

router.get("/status", (_req, res) => {
  return ok(res, aiService.status(), "AI module status");
});

router.post("/insights", async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const result = await aiService.generateInsights(req.user!.shopId!, req.body?.prompt);
    return ok(res, result, "AI insight");
  } catch (e) { next(e); }
});

export default router;
