import { Router } from "express";
import { expenseController } from "../controllers/expense.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createExpenseSchema, expenseIdSchema, updateExpenseSchema } from "../validators/expense.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createExpenseSchema), expenseController.create);
router.get("/", expenseController.list);
router.get("/summary", expenseController.summary);
router.get("/:id", validate(expenseIdSchema), expenseController.getById);
router.put("/:id", validate(updateExpenseSchema), expenseController.update);
router.delete("/:id", validate(expenseIdSchema), expenseController.remove);

export default router;
