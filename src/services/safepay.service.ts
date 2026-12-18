import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { hmacSha512Hex, timingSafeEqualHex } from "../utils/payment";

export type SafepayTracker = {
  token: string;
  state?: string;
  intent?: string;
  mode?: string;
  environment?: string;
};

type SafepayCreateSessionResponse = {
  data?: { tracker?: SafepayTracker };
  status?: { errors?: any[]; message?: string };
};

type SafepayPassportResponse = { data?: string };
type SafepayReporterResponse = { data?: any; status?: { errors?: any[]; message?: string } };

const baseUrl = () => {
  if (env.safepayApiBaseUrl) return env.safepayApiBaseUrl;
  return env.safepayEnv === "production" ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com";
};

const checkoutBase = () => {
  if (env.safepayCheckoutBaseUrl) return env.safepayCheckoutBaseUrl;
  return env.safepayEnv === "production" ? "https://getsafepay.com" : "https://sandbox.api.getsafepay.com";
};

const requireSafepayConfig = () => {
  if (!env.safepaySecretKey) throw new AppError("Safepay secret key is not configured", 500);
  if (!env.safepayPublicKey) throw new AppError("Safepay public/merchant API key is not configured", 500);
};

async function sfpFetch<T>(path: string, init: RequestInit & { authSecret?: boolean } = {}): Promise<T> {
  const url = `${baseUrl()}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init.headers as Record<string, string> | undefined) || {}),
  };
  if (init.authSecret !== false) headers["X-SFPY-MERCHANT-SECRET"] = env.safepaySecretKey;

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // non-json response
  }

  if (!res.ok) {
    const msg = json?.status?.message || json?.message || `Safepay API error (${res.status})`;
    throw new AppError(msg, 502, { status: res.status, body: json ?? text });
  }
  return (json ?? {}) as T;
}

export const safepayService = {
  isConfigured() {
    return Boolean(env.safepaySecretKey && env.safepayPublicKey);
  },

  async createCheckoutSession(args: {
    amountMinor: number; // PKR paisa (lowest denomination)
    currency: string;
    orderId: string;
    reference: string;
    customer?: { email?: string | null; phone?: string | null; name?: string | null };
    redirectUrl: string;
    cancelUrl: string;
    source?: "hosted" | "mobile" | "popup";
  }) {
    requireSafepayConfig();

    const session = await sfpFetch<SafepayCreateSessionResponse>("/order/payments/v3/", {
      method: "POST",
      body: JSON.stringify({
        merchant_api_key: env.safepayPublicKey,
        intent: "CYBERSOURCE",
        mode: "payment",
        entry_mode: "raw",
        currency: args.currency,
        amount: args.amountMinor,
        metadata: {
          source: args.source || "hosted",
          order_id: args.orderId,
          local_reference: args.reference,
        },
      }),
    });

    const tracker = session?.data?.tracker;
    const trackerToken = tracker?.token;
    if (!trackerToken) throw new AppError("Safepay did not return a tracker token", 502, session);

    const passport = await sfpFetch<SafepayPassportResponse>("/client/passport/v1/token", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const tbt = passport?.data;
    if (!tbt || typeof tbt !== "string") throw new AppError("Safepay did not return an authentication token", 502, passport);

    const url = new URL("/checkout/pay", checkoutBase());
    url.searchParams.set("environment", env.safepayEnv === "production" ? "production" : "sandbox");
    url.searchParams.set("tracker", trackerToken);
    url.searchParams.set("tbt", tbt);
    url.searchParams.set("source", args.source || "hosted");
    url.searchParams.set("redirect_url", args.redirectUrl);
    url.searchParams.set("cancel_url", args.cancelUrl);

    return {
      trackerToken,
      trackerState: tracker?.state ?? null,
      intent: tracker?.intent ?? "CYBERSOURCE",
      mode: tracker?.mode ?? "payment",
      checkoutUrl: url.toString(),
      raw: session,
    };
  },

  async fetchPayment(trackerToken: string) {
    requireSafepayConfig();
    const res = await sfpFetch<SafepayReporterResponse>(`/reporter/api/v1/payments/${encodeURIComponent(trackerToken)}`, {
      method: "GET",
    });
    return res?.data;
  },

  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined) {
    if (!env.safepayWebhookSecret) throw new AppError("Safepay webhook secret is not configured", 500);
    const sig = (signatureHeader || "").trim();
    if (!sig) return false;
    // Safepay docs: HMAC-SHA512 of raw payload using shared secret, hex digest, header X-SFPY-SIGNATURE
    const expected = hmacSha512Hex(env.safepayWebhookSecret, rawBody);
    return timingSafeEqualHex(expected, sig);
  },
};
