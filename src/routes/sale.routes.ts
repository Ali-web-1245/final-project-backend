import { Router } from "express";
import { saleController } from "../controllers/sale.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createSaleSchema, saleIdSchema } from "../validators/sale.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createSaleSchema), saleController.create);
router.get("/", saleController.list);
router.get("/summary", saleController.summary);
router.get("/:id", validate(saleIdSchema), saleController.getById);

export default router;
