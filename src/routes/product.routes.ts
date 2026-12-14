import { Router } from "express";
import { productController } from "../controllers/product.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createProductSchema, productIdSchema, updateProductSchema } from "../validators/product.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createProductSchema), productController.create);
router.get("/", productController.list);
router.get("/:id", validate(productIdSchema), productController.getById);
router.put("/:id", validate(updateProductSchema), productController.update);
router.delete("/:id", validate(productIdSchema), productController.remove);

export default router;
