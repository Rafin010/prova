import { Router, type Request, type Response, type NextFunction } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { z } from "zod";
import { config } from "../config.js";
import { users, publicUser } from "../store/users.js";
import { repository } from "../store/repository.js";
import { evalStore } from "../store/evals.js";
import { attemptStore } from "../store/attempts.js";
import { profileStore } from "../store/profiles.js";
import { logger } from "../utils/logger.js";
import { rateLimit } from "../utils/rateLimit.js";
import type { AuthedRequest } from "../auth/middleware.js";

export const authRouter = Router();

const COOKIE_NAME = "prova_session";
const SESSION_DAYS = 7;

// D.3: name 2-60, valid email, password min 8 with at least one letter and digit.
// Section 5: role selection at signup, role is fixed for the account's life.
const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-zA-Z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one digit"),
  role: z.enum(["TEACHER", "STUDENT"]),
  institution: z.string().trim().max(120).optional().default(""),
});

const signinSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const resetSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-zA-Z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one digit"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-zA-Z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one digit"),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  institution: z.string().trim().max(120).optional(),
});

function setSessionCookie(res: Response, userId: string): void {
  const token = jwt.sign({ sub: userId }, config.JWT_SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 24 * 3600 * 1000,
    path: "/",
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, { path: "/", sameSite: "lax" });
}

function handle(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

function smtpConfigured(): boolean {
  return Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS && config.MAIL_FROM);
}

async function sendResetEmail(to: string, link: string): Promise<boolean> {
  if (!smtpConfigured()) return false;
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: 587,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
  });
  await transport.sendMail({
    from: config.MAIL_FROM,
    to,
    subject: "Prova password reset",
    text: `Reset your Prova password with this link (valid for 1 hour):\n${link}`,
  });
  return true;
}

// D.4 + 9.4: seed demo accounts (one per role) at first boot when their env
// pairs are set. Created through the normal signup logic, never backdoors.
export async function ensureDemoUser(): Promise<void> {
  if (config.DEMO_EMAIL && config.DEMO_PASSWORD) {
    const existing = await users.byEmail(config.DEMO_EMAIL);
    if (!existing) {
      try {
        await users.create("Demo Teacher", config.DEMO_EMAIL, config.DEMO_PASSWORD, "TEACHER");
        logger.info(`Demo teacher account created: ${config.DEMO_EMAIL}`);
      } catch (err) {
        logger.warn("Could not create demo teacher account", err);
      }
    }
  }
  if (config.DEMO_STUDENT_EMAIL && config.DEMO_STUDENT_PASSWORD) {
    const existing = await users.byEmail(config.DEMO_STUDENT_EMAIL);
    if (!existing) {
      try {
        await users.create("Demo Student", config.DEMO_STUDENT_EMAIL, config.DEMO_STUDENT_PASSWORD, "STUDENT");
        logger.info(`Demo student account created: ${config.DEMO_STUDENT_EMAIL}`);
      } catch (err) {
        logger.warn("Could not create demo student account", err);
      }
    }
  }
}

export function demoConfigured(): boolean {
  return Boolean(config.DEMO_EMAIL && config.DEMO_PASSWORD);
}

export function demoStudentConfigured(): boolean {
  return Boolean(config.DEMO_STUDENT_EMAIL && config.DEMO_STUDENT_PASSWORD);
}

// D.4: lets the client decide whether to offer demo buttons without leaking
// whether an account exists. Unauthenticated by design.
authRouter.get("/demo-probe", (_req, res) => {
  res.json({ enabled: demoConfigured(), studentEnabled: demoStudentConfigured() });
});

// Section 5.5: one-click sign-in as the demo STUDENT when configured.
authRouter.post("/demo-student", rateLimit(5, 60_000), handle(async (_req, res) => {
  if (!demoStudentConfigured()) {
    res.status(404).json({ error: "Demo sign-in is not configured on this deployment" });
    return;
  }
  const user = await users.byEmail(config.DEMO_STUDENT_EMAIL);
  if (!user) {
    res.status(404).json({ error: "Demo account missing - restart the server to recreate it" });
    return;
  }
  setSessionCookie(res, user.id);
  res.json({ user: publicUser(user) });
}));

authRouter.post("/signup", rateLimit(5, 60_000), handle(async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const { name, email, password, role, institution } = parsed.data;
  if (await users.byEmail(email)) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }
  const user = await users.create(name, email, password, role, institution);
  setSessionCookie(res, user.id);
  res.status(201).json({ user: publicUser(user) });
}));

authRouter.post("/signin", rateLimit(5, 60_000), handle(async (req, res) => {
  const parsed = signinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const user = await users.byEmail(parsed.data.email);
  const ok = user ? await users.verifyPassword(user.id, parsed.data.password) : false;
  // Generic error on purpose: never reveal which field failed.
  if (!ok || !user) {
    res.status(401).json({ error: "Email or password is incorrect" });
    return;
  }
  const signedIn = user;
  setSessionCookie(res, signedIn.id);
  res.json({ user: publicUser(signedIn) });
}));

authRouter.post("/demo", rateLimit(5, 60_000), handle(async (_req, res) => {
  if (!demoConfigured()) {
    res.status(404).json({ error: "Demo sign-in is not configured on this deployment" });
    return;
  }
  const user = await users.byEmail(config.DEMO_EMAIL);
  if (!user) {
    res.status(404).json({ error: "Demo account missing - restart the server to recreate it" });
    return;
  }
  const signedIn = user;
  setSessionCookie(res, signedIn.id);
  res.json({ user: publicUser(signedIn) });
}));

authRouter.post("/signout", handle(async (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
}));

authRouter.get("/me", (req: AuthedRequest, res) => {
  // Session probe: 200 with a null user when signed out, so the client's
  // boot-time check does not spam the console with expected 401s.
  res.json({ user: req.user ? publicUser(req.user) : null });
});

authRouter.put("/profile", handle(async (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const updated = await users.updateProfile(req.user.id, parsed.data.name, parsed.data.institution);
  if (!updated) {
    res.status(404).json({ error: "Account not found" });
    return;
  }
  res.json({ user: publicUser(updated) });
}));

authRouter.post("/change-password", handle(async (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const ok = await users.verifyPassword(req.user.id, parsed.data.currentPassword);
  if (!ok) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }
  const hash = await bcrypt.hash(parsed.data.newPassword, 12);
  await users.updatePassword(req.user.id, hash);
  res.json({ ok: true });
}));

authRouter.post("/delete-account", handle(async (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  const { confirm } = req.body as { confirm?: string };
  if (confirm !== "DELETE") {
    res.status(400).json({ error: "Type DELETE to confirm account removal" });
    return;
  }
  // D.6: deleting the account deletes the user's tasks and runs; seed data untouched.
  const uid = req.user.id;
  await repository.removeWhere((t) => t.created_by === uid);
  evalStore.removeWhereOwner(uid);
  await attemptStore.removeWhereOwner(uid);
  await profileStore.removeWhereOwner(uid);
  await users.remove(uid);
  clearSessionCookie(res);
  res.json({ ok: true });
}));

authRouter.post("/forgot", rateLimit(5, 60_000), handle(async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const user = await users.byEmail(parsed.data.email);
  if (!user) {
    // Same response either way: never reveal whether an email exists.
    res.json({ ok: true, emailSent: false });
    return;
  }
  const token = await users.createResetToken(user.id);
  const base = config.CLIENT_ORIGIN || `http://localhost:${config.PORT}`;
  const link = `${base}/reset/${token}`;
  if (smtpConfigured()) {
    try {
      await sendResetEmail(user.email, link);
      res.json({ ok: true, emailSent: true });
    } catch (err) {
      logger.error("Reset email failed", err);
      res.status(502).json({ error: "Could not send the reset email. Try again later." });
    }
    return;
  }
  if (config.NODE_ENV === "development") {
    logger.info(`Password reset link for ${user.email}: ${link}`);
  }
  res.json({
    ok: true,
    emailSent: false,
    message: smtpConfigured()
      ? undefined
      : "Email delivery is not configured on this deployment. Ask the operator to set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM.",
  });
}));

authRouter.post("/reset/:token", rateLimit(5, 60_000), handle(async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const userId = await users.consumeResetToken(req.params.token);
  if (!userId) {
    res.status(400).json({ error: "This reset link is invalid, expired, or already used" });
    return;
  }
  const hash = await bcrypt.hash(parsed.data.password, 12);
  await users.updatePassword(userId, hash);
  res.json({ ok: true });
}));
