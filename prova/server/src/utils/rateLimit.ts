import type { Request, Response, NextFunction } from "express";

export interface RateLimitOptions {
  skip?: (req: Request) => boolean;
}

// In-memory fixed-window rate limiter, shared by all routes.
export function rateLimit(max: number, windowMs: number, options: RateLimitOptions = {}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (options.skip?.(req)) {
      next();
      return;
    }
    const key = req.ip ?? "unknown";
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now > b.resetAt) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count++;
    if (b.count > max) {
      res.status(429).json({ error: "Rate limit exceeded" });
      return;
    }
    next();
  };
}
