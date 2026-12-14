import { Router } from "express";
import { shopController } from "../controllers/shop.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createShopSchema, updateShopSchema } from "../validators/shop.validator";

const router = Router();
router.use(auth);
router.post("/", validate(createShopSchema), shopController.create);
router.get("/me", shopController.getMine);
router.put("/me", validate(updateShopSchema), shopController.update);

export default router;
