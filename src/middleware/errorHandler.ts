import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.details ?? undefined,
    });
  }

  // Prisma known errors
  const anyErr = err as any;
  if (anyErr?.code === "P2002") {
    return res.status(409).json({ success: false, message: "A record with this value already exists." });
  }
  if (anyErr?.code === "P2025") {
    return res.status(404).json({ success: false, message: "Record not found." });
  }

  console.error("Unhandled error:", err);
  return res.status(500).json({ success: false, message: "Internal server error" });
};
