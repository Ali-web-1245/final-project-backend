-- CreateEnum
CREATE TYPE "PaymentRequestStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('SAFEPAY');

-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'ONLINE';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "paymentRequestId" TEXT;

-- CreateTable
CREATE TABLE "PaymentRequest" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "customerId" TEXT,
    "gateway" "PaymentGateway" NOT NULL DEFAULT 'SAFEPAY',
    "status" "PaymentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'PKR',
    "localReference" TEXT NOT NULL,
    "gatewayTrackerToken" TEXT,
    "checkoutUrl" TEXT,
    "gatewayIntent" TEXT,
    "gatewayMode" TEXT,
    "gatewayState" TEXT,
    "signatureVerifiedAt" TIMESTAMP(3),
    "lastVerifiedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "expiredAt" TIMESTAMP(3),
    "lastWebhookEventType" TEXT,
    "lastWebhookEventId" TEXT,
    "lastWebhookPayload" JSONB,
    "metadata" JSONB,
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_localReference_key" ON "PaymentRequest"("localReference");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_gatewayTrackerToken_key" ON "PaymentRequest"("gatewayTrackerToken");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_lastWebhookEventId_key" ON "PaymentRequest"("lastWebhookEventId");

-- CreateIndex
CREATE INDEX "PaymentRequest_shopId_idx" ON "PaymentRequest"("shopId");

-- CreateIndex
CREATE INDEX "PaymentRequest_saleId_idx" ON "PaymentRequest"("saleId");

-- CreateIndex
CREATE INDEX "PaymentRequest_shopId_status_idx" ON "PaymentRequest"("shopId", "status");

-- CreateIndex
CREATE INDEX "PaymentRequest_shopId_createdAt_idx" ON "PaymentRequest"("shopId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_paymentRequestId_key" ON "Payment"("paymentRequestId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
