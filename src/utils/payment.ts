import crypto from "crypto";

export const timingSafeEqualHex = (a: string, b: string) => {
  const aa = Buffer.from((a || "").trim().toLowerCase(), "utf8");
  const bb = Buffer.from((b || "").trim().toLowerCase(), "utf8");
  if (aa.length !== bb.length) return false;
  return crypto.timingSafeEqual(aa, bb);
};

export const hmacSha512Hex = (secret: string, payload: Buffer | string) => {
  return crypto.createHmac("sha512", secret).update(payload).digest("hex");
};

export const makeLocalReference = (prefix = "payreq") => {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(6).toString("hex");
  return `${prefix}_${ts}_${rand}`;
};
