import { Router } from "express";
import { reportController } from "../controllers/report.controller";
import { auth, requireShop } from "../middleware/auth";

const router = Router();
router.use(auth, requireShop);
router.get("/daily", reportController.daily);
router.get("/weekly", reportController.weekly);
router.get("/monthly", reportController.monthly);
router.get("/outstanding", reportController.outstanding);

export default router;
