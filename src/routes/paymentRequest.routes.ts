import { Router } from "express";
import { paymentRequestController } from "../controllers/paymentRequest.controller";
import { auth, requireShop } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { paymentRequestIdSchema } from "../validators/paymentRequest.validator";

const router = Router();

// Public webhook endpoint (Safepay server-to-server). Signature is verified in service.
router.post("/webhook/safepay", paymentRequestController.safepayWebhook);

// Authenticated shop endpoints
router.use(auth, requireShop);
router.get("/:id", validate(paymentRequestIdSchema), paymentRequestController.getById);

export default router;
