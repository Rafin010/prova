import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { users, type User } from "../store/users.js";
import { logger } from "../utils/logger.js";

const COOKIE_NAME = "prova_session";

export interface AuthedRequest extends Request {
  user?: User;
}

/**
 * Optional: parses the session cookie and attaches req.user when the token is
 * valid. Never rejects. Applied globally so every handler can see the user.
 */
export async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (token && config.JWT_SECRET) {
      const payload = jwt.verify(token, config.JWT_SECRET) as { sub?: string };
      if (payload.sub) {
        const user = await users.byId(payload.sub);
        if (user) req.user = user;
      }
    }
  } catch {
    /* invalid or expired token: treat as signed out */
  }
  next();
}

/**
 * Guard for app API routes: everything except /api/auth/*, /api/stats/public
 * and /api/health must present a valid session cookie.
 */
export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Sign in to use the Prova API" });
    return;
  }
  next();
}

// Section 2.3: every protected endpoint checks the role on the server.
// Client-side hiding alone is not security.
export function requireRole(role: "TEACHER" | "STUDENT") {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Sign in to use the Prova API" });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: `This endpoint is restricted to the ${role.toLowerCase()} face` });
      return;
    }
    next();
  };
}

export function requireJwtSecret(): void {
  // config.JWT_SECRET is dev-fallback generated; the raw env decides here.
  if (config.NODE_ENV === "production" && !process.env.JWT_SECRET) {
    logger.error("FATAL: JWT_SECRET is not set. Refusing to start in production without a session secret.");
    process.exit(1);
  }
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 16) {
    logger.error("FATAL: JWT_SECRET must be at least 16 characters. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
    process.exit(1);
  }
}
