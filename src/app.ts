import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./routes/auth.routes";
import shopRoutes from "./routes/shop.routes";
import customerRoutes from "./routes/customer.routes";
import ledgerRoutes from "./routes/ledger.routes";
import saleRoutes from "./routes/sale.routes";
import expenseRoutes from "./routes/expense.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import productRoutes from "./routes/product.routes";
import reportRoutes from "./routes/report.routes";
import aiRoutes from "./routes/ai.routes";
import paymentRequestRoutes from "./routes/paymentRequest.routes";
import { errorHandler } from "./middleware/errorHandler";

export const createApp = () => {
  const app = express();
  app.use(helmet());
  app.use(cors());
  app.use(express.json({
    verify: (req: any, _res, buf) => {
      // Preserve raw body for webhook signature verification (e.g. Safepay HMAC).
      req.rawBody = buf;
    },
  }));
  app.use(morgan("dev"));

  app.get("/api/health", (_req, res) => {
    res.json({ success: true, message: "Digital Khata API running", data: { status: "ok", timestamp: new Date().toISOString() } });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/shop", shopRoutes);
  app.use("/api/customers", customerRoutes);
  app.use("/api/ledger", ledgerRoutes);
  app.use("/api/sales", saleRoutes);
  app.use("/api/expenses", expenseRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/payment-requests", paymentRequestRoutes);

  app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
  });

  app.use(errorHandler);
  return app;
};
