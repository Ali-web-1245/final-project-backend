import { Router } from "express";
import { ledgerController } from "../controllers/ledger.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createTransactionSchema, customerLedgerSchema } from "../validators/ledger.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createTransactionSchema), ledgerController.create);
router.get("/", ledgerController.listShopTransactions);
router.get("/customer/:customerId", validate(customerLedgerSchema), ledgerController.listByCustomer);

export default router;
