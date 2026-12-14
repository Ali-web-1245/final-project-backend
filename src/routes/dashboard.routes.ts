import { Router } from "express";
import { dashboardController } from "../controllers/dashboard.controller";
import { auth, requireShop } from "../middleware/auth";

const router = Router();
router.use(auth, requireShop);
router.get("/overview", dashboardController.overview);

export default router;
