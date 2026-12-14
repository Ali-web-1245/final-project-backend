import { Router } from "express";
import { customerController } from "../controllers/customer.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createCustomerSchema, customerIdSchema, updateCustomerSchema } from "../validators/customer.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createCustomerSchema), customerController.create);
router.get("/", customerController.list);
router.get("/:id", validate(customerIdSchema), customerController.getById);
router.put("/:id", validate(updateCustomerSchema), customerController.update);
router.delete("/:id", validate(customerIdSchema), customerController.remove);

export default router;
