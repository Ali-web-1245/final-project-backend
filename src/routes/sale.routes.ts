import { Router } from "express";
import { saleController } from "../controllers/sale.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createSaleSchema, recordPaymentSchema, saleIdSchema } from "../validators/sale.validator";
import { paymentRequestController } from "../controllers/paymentRequest.controller";
import { createPaymentRequestSchema, saleIdParamsSchema } from "../validators/paymentRequest.validator";

const router = Router();
router.use(auth, requireShop);
router.post("/", validate(createSaleSchema), saleController.create);
router.get("/", saleController.list);
router.get("/summary", saleController.summary);
router.get("/:id", validate(saleIdSchema), saleController.getById);
router.post("/:id/payments", validate(recordPaymentSchema), saleController.recordPayment);
router.post("/:id/payment-link", validate(createPaymentRequestSchema), paymentRequestController.createForSale);
router.get("/:id/payment-requests", validate(saleIdParamsSchema), paymentRequestController.listForSale);

export default router;
