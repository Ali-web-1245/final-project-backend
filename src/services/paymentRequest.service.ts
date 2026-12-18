import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { decimal, toMoney } from "../utils/money";
import { makeLocalReference } from "../utils/payment";
import { env } from "../config/env";
import { safepayService } from "./safepay.service";

const toMinorUnits = (amount: number) => Math.round(toMoney(amount) * 100);

const assertSalePayable = (sale: any) => {
  if (!sale) throw new AppError("Sale not found", 404);
  if (sale.status !== "COMPLETED") throw new AppError("Cannot collect payment for a cancelled sale", 400);
  if (!sale.customerId) throw new AppError("Online payment links require a customer-linked invoice", 400);
  const due = toMoney(sale.dueAmount);
  if (due <= 0) throw new AppError("Sale is already fully paid", 400);
  return due;
};

export const paymentRequestService = {
  async createForSale(
    shopId: string,
    saleId: string,
    data: { amount?: number; returnUrl?: string; cancelUrl?: string; source?: "hosted" | "mobile" | "popup" }
  ) {
    if (!safepayService.isConfigured()) {
      throw new AppError("Safepay is not configured. Set SAFEPAY_* environment variables before creating online payment requests.", 503);
    }

    const sale = await prisma.sale.findFirst({
      where: { id: saleId, shopId },
      include: { customer: { select: { id: true, name: true, email: true, phone: true } } },
    });
    const due = assertSalePayable(sale);
    if (!sale) throw new AppError("Sale not found", 404);
    const amount = toMoney(data.amount ?? due);
    if (!(amount > 0)) throw new AppError("Amount must be greater than zero", 400);
    if (amount - due > 0.0001) throw new AppError(`Amount exceeds outstanding due (${due.toFixed(2)})`, 400);

    const localReference = makeLocalReference("dkpay");
    const currency = env.safepayCurrency || "PKR";
    const base = env.paymentLinkBaseUrl; // optional; used for redirect/cancel return URLs passed to Safepay
    const returnUrl = data.returnUrl || (base ? `${base}/payment-result?ref=${encodeURIComponent(localReference)}&status=success` : "https://example.com/payment/success");
    const cancelUrl = data.cancelUrl || (base ? `${base}/payment-result?ref=${encodeURIComponent(localReference)}&status=cancelled` : "https://example.com/payment/cancelled");

    const pr = await prisma.paymentRequest.create({
      data: {
        shopId,
        saleId: sale.id,
        customerId: sale.customerId,
        gateway: "SAFEPAY",
        status: "PENDING",
        amount: decimal(amount),
        currency,
        localReference,
        metadata: {
          returnUrl,
          cancelUrl,
          source: data.source || "hosted",
          saleInvoiceNumber: sale.invoiceNumber,
        } as any,
      },
    });

    try {
      const session = await safepayService.createCheckoutSession({
        amountMinor: toMinorUnits(amount),
        currency,
        orderId: sale.invoiceNumber,
        reference: localReference,
        customer: sale.customer ? { email: sale.customer.email, phone: sale.customer.phone, name: sale.customer.name } : undefined,
        redirectUrl: returnUrl,
        cancelUrl,
        source: data.source || "hosted",
      });

      const updated = await prisma.paymentRequest.update({
        where: { id: pr.id },
        data: {
          gatewayTrackerToken: session.trackerToken,
          checkoutUrl: session.checkoutUrl,
          gatewayIntent: session.intent,
          gatewayMode: session.mode,
          gatewayState: session.trackerState,
        },
        include: { sale: { select: { id: true, invoiceNumber: true, dueAmount: true, paymentStatus: true } } },
      });

      return {
        id: updated.id,
        status: updated.status,
        amount: toMoney(updated.amount),
        currency: updated.currency,
        localReference: updated.localReference,
        checkoutUrl: updated.checkoutUrl,
        trackerToken: updated.gatewayTrackerToken,
        sale: updated.sale,
        expiresNote: "Checkout auth token is short-lived; generate a fresh link if the customer pays later.",
      };
    } catch (err: any) {
      await prisma.paymentRequest.update({
        where: { id: pr.id },
        data: {
          status: "FAILED",
          failedAt: new Date(),
          failureReason: err?.message?.slice(0, 500) || "Failed to create Safepay checkout session",
        },
      }).catch(() => undefined);
      throw err;
    }
  },

  async getById(shopId: string, id: string) {
    const pr = await prisma.paymentRequest.findFirst({
      where: { id, shopId },
      include: {
        sale: { select: { id: true, invoiceNumber: true, netAmount: true, paidAmount: true, dueAmount: true, paymentStatus: true, status: true } },
        customer: { select: { id: true, name: true, phone: true } },
        payment: true,
      },
    });
    if (!pr) throw new AppError("Payment request not found", 404);
    return pr;
  },

  async listForSale(shopId: string, saleId: string) {
    const sale = await prisma.sale.findFirst({ where: { id: saleId, shopId }, select: { id: true } });
    if (!sale) throw new AppError("Sale not found", 404);
    return prisma.paymentRequest.findMany({
      where: { shopId, saleId },
      orderBy: { createdAt: "desc" },
      include: { payment: { select: { id: true, amount: true, paidAt: true, method: true, reference: true } } },
    });
  },

  // Webhook handling (no auth, signature verified before mutation)
  async handleSafepayWebhook(event: any, rawBody: Buffer, signatureHeader?: string) {
    const signatureValid = safepayService.verifyWebhookSignature(rawBody, signatureHeader);
    if (!signatureValid) throw new AppError("Invalid webhook signature", 401);

    const eventType = String(event?.type || "");
    const eventToken = typeof event?.token === "string" ? event.token : null;
    const data = event?.data || {};
    const trackerToken = typeof data?.tracker === "string" ? data.tracker : null;
    const localRef = typeof data?.metadata?.local_reference === "string" ? data.metadata.local_reference : null;
    const amountMinor = typeof data?.amount === "number" ? data.amount : (typeof data?.amount === "string" ? Number(data.amount) : null);
    const currency = typeof data?.currency === "string" ? data.currency : null;

    if (!trackerToken && !localRef) throw new AppError("Webhook missing tracker/reference", 400);

    const supported = new Set(["payment.succeeded", "payment.failed"]);
    if (!supported.has(eventType)) {
      return { ignored: true, reason: `Unsupported event type: ${eventType || "unknown"}` };
    }

    try {
      return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        if (eventToken) {
          const existingByEvent = await tx.paymentRequest.findFirst({ where: { lastWebhookEventId: eventToken } });
          if (existingByEvent) {
            return { ok: true, idempotent: true, paymentRequestId: existingByEvent.id, reason: "event_already_processed" };
          }
        }

        const pr = await tx.paymentRequest.findFirst({
          where: {
            OR: [
              ...(trackerToken ? [{ gatewayTrackerToken: trackerToken }] : []),
              ...(localRef ? [{ localReference: localRef }] : []),
            ],
          },
        });
        if (!pr) throw new AppError("Payment request not found for webhook", 404);

        const baseUpdate: any = {
          lastWebhookEventType: eventType || null,
          lastWebhookEventId: eventToken,
          lastWebhookPayload: event as any,
          signatureVerifiedAt: new Date(),
          lastVerifiedAt: new Date(),
          gatewayState: typeof data?.state === "string" ? data.state : pr.gatewayState,
        };

        if (pr.status === "PAID") {
          await tx.paymentRequest.update({ where: { id: pr.id }, data: baseUpdate }).catch(() => undefined);
          return { ok: true, idempotent: true, paymentRequestId: pr.id, reason: "already_paid" };
        }

        if (trackerToken && pr.gatewayTrackerToken && trackerToken !== pr.gatewayTrackerToken) {
          throw new AppError("Tracker token mismatch", 400);
        }
        if (localRef && localRef !== pr.localReference) {
          throw new AppError("Local reference mismatch", 400);
        }

        const trackerToVerify = pr.gatewayTrackerToken || trackerToken;
        if (!trackerToVerify) throw new AppError("Missing tracker token for verification", 400);

        const reporter = await safepayService.fetchPayment(trackerToVerify);
        const tracker = (reporter as any)?.tracker || reporter;
        const trackerState = tracker?.state;
        const reporterAmount = (reporter as any)?.purchase_totals?.quote_amount?.amount ?? tracker?.purchase_totals?.quote_amount?.amount;
        const reporterCurrency = (reporter as any)?.purchase_totals?.quote_amount?.currency ?? tracker?.purchase_totals?.quote_amount?.currency ?? currency;

        const expectedMinor = toMinorUnits(toMoney(pr.amount));
        const gotMinor = typeof amountMinor === "number" && Number.isFinite(amountMinor) ? amountMinor : (typeof reporterAmount === "number" ? reporterAmount : null);
        if (gotMinor !== null && gotMinor !== expectedMinor) {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "FAILED", failedAt: new Date(), failureReason: `Amount mismatch (expected ${expectedMinor}, got ${gotMinor})` },
          });
          throw new AppError("Webhook amount does not match payment request", 400);
        }
        if (currency && pr.currency && currency.toUpperCase() !== pr.currency.toUpperCase()) {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "FAILED", failedAt: new Date(), failureReason: `Currency mismatch (${currency} != ${pr.currency})` },
          });
          throw new AppError("Webhook currency does not match payment request", 400);
        }
        if (reporterCurrency && pr.currency && String(reporterCurrency).toUpperCase() !== pr.currency.toUpperCase()) {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "FAILED", failedAt: new Date(), failureReason: `Reporter currency mismatch (${reporterCurrency} != ${pr.currency})` },
          });
          throw new AppError("Verified currency does not match payment request", 400);
        }

        if (eventType === "payment.failed") {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "FAILED", failedAt: new Date(), failureReason: String(data?.reason || data?.message || "Payment failed") },
          });
          return { ok: true, idempotent: false, paymentRequestId: pr.id, status: "FAILED" };
        }

        if (trackerState !== "TRACKER_ENDED") {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "PENDING", failureReason: `Payment succeeded event received but tracker state is ${String(trackerState)}` },
          });
          // Return non-2xx at controller level by throwing so gateway can retry when state settles.
          throw new AppError("Payment not confirmed as ended by Safepay reporter yet", 409);
        }

        const sale = await tx.sale.findFirst({ where: { id: pr.saleId, shopId: pr.shopId } });
        if (!sale) throw new AppError("Sale not found for payment request", 404);
        if (sale.status !== "COMPLETED") throw new AppError("Cannot apply payment to cancelled sale", 400);
        if (sale.customerId !== pr.customerId) throw new AppError("Payment request customer mismatch", 400);

        const due = toMoney(sale.dueAmount);
        const amt = toMoney(pr.amount);
        if (amt - due > 0.0001) {
          await tx.paymentRequest.update({
            where: { id: pr.id },
            data: { ...baseUpdate, status: "FAILED", failedAt: new Date(), failureReason: "Amount exceeds due at confirmation time" },
          });
          throw new AppError("Payment amount exceeds outstanding due", 400);
        }

        const existingPayment = await tx.payment.findUnique({ where: { paymentRequestId: pr.id } }).catch(() => null);
        if (existingPayment) {
          await tx.paymentRequest.update({ where: { id: pr.id }, data: { ...baseUpdate, status: "PAID", paidAt: pr.paidAt ?? new Date() } });
          return { ok: true, idempotent: true, paymentRequestId: pr.id, paymentId: existingPayment.id, reason: "payment_record_exists" };
        }

        const paidAtRaw = data?.paid_at ? new Date((data.paid_at.seconds ?? 0) * 1000) : new Date();
        const paidAt = Number.isNaN(paidAtRaw.getTime()) ? new Date() : paidAtRaw;

        const payment = await tx.payment.create({
          data: {
            shopId: pr.shopId,
            saleId: pr.saleId,
            customerId: pr.customerId,
            paymentRequestId: pr.id,
            amount: decimal(amt),
            method: "ONLINE",
            note: `Online payment (Safepay) for sale ${sale.invoiceNumber}`,
            reference: pr.localReference,
            idempotencyKey: `safepay:${pr.localReference}`,
            paidAt,
          },
        });

        if (sale.customerId) {
          await tx.transaction.create({
            data: {
              shopId: pr.shopId,
              customerId: sale.customerId,
              type: "PAYMENT",
              amount: decimal(amt),
              note: `Online payment received for sale ${sale.invoiceNumber}`,
              reference: sale.id,
            },
          });
        }

        const newPaid = toMoney(toMoney(sale.paidAmount) + amt);
        const newDue = toMoney(Math.max(0, toMoney(sale.netAmount) - newPaid));
        const newStatus = newDue <= 0 ? "PAID" : "PARTIAL";

        await tx.sale.update({
          where: { id: sale.id },
          data: { paidAmount: decimal(newPaid), dueAmount: decimal(newDue), paymentStatus: newStatus },
        });

        await tx.paymentRequest.update({
          where: { id: pr.id },
          data: { ...baseUpdate, status: "PAID", paidAt, failureReason: null },
        });

        return { ok: true, idempotent: false, paymentRequestId: pr.id, paymentId: payment.id, status: "PAID" };
      });
    } catch (err: any) {
      if (err?.code === "P2002" && eventToken) {
        const existing = await prisma.paymentRequest.findFirst({ where: { lastWebhookEventId: eventToken } });
        if (existing) return { ok: true, idempotent: true, paymentRequestId: existing.id, reason: "event_conflict" };
      }
      if (err?.code === "P2002") {
        const existing = await prisma.paymentRequest.findFirst({
          where: { OR: [ ...(trackerToken ? [{ gatewayTrackerToken: trackerToken }] : []), ...(localRef ? [{ localReference: localRef }] : []) ] },
        });
        if (existing?.status === "PAID") return { ok: true, idempotent: true, paymentRequestId: existing.id, reason: "paid_conflict" };
      }
      throw err;
    }
  },
};
