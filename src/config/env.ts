import "dotenv/config";

const normalizeBaseUrl = (value: string) => value.trim().replace(/\/+$/, "");

export const env = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || "dev-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: process.env.DATABASE_URL || "",
  aiProvider: process.env.AI_PROVIDER || "",
  aiApiKey: process.env.AI_API_KEY || "",
  aiModel: process.env.AI_MODEL || "",

  // Safepay
  safepayEnv: (process.env.SAFEPAY_ENV || "sandbox").toLowerCase(),
  safepayApiBaseUrl: normalizeBaseUrl(process.env.SAFEPAY_API_BASE_URL || ""),
  safepayCheckoutBaseUrl: normalizeBaseUrl(process.env.SAFEPAY_CHECKOUT_BASE_URL || ""),
  safepaySecretKey: process.env.SAFEPAY_SECRET_KEY || "",
  safepayPublicKey: process.env.SAFEPAY_PUBLIC_KEY || process.env.SAFEPAY_MERCHANT_API_KEY || "",
  safepayWebhookSecret: process.env.SAFEPAY_WEBHOOK_SECRET || "",
  safepayCurrency: (process.env.SAFEPAY_CURRENCY || "PKR").toUpperCase(),
  safepayWebhookToleranceSeconds: Number(process.env.SAFEPAY_WEBHOOK_TOLERANCE_SECONDS || 0),
  paymentLinkBaseUrl: normalizeBaseUrl(process.env.PAYMENT_LINK_BASE_URL || process.env.APP_PUBLIC_URL || ""),
};
