import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { logger } from "../utils/logger.js";

export const ROLE_VALUES = ["TEACHER", "STUDENT"] as const;
export type Role = (typeof ROLE_VALUES)[number];

export const userSchema = z.object({
  id: z.string(),
  name: z.string().min(2).max(60),
  email: z.string().email(),
  passwordHash: z.string().min(10),
  // Two faces (Section 2.3). Existing accounts predate roles and were created
  // by the teacher face, so they default to TEACHER.
  role: z.enum(ROLE_VALUES).default("TEACHER"),
  institution: z.string().max(120).optional().default(""),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export interface ResetToken {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  used: boolean;
}

interface UsersFile {
  users: User[];
  resetTokens: ResetToken[];
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function dataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "data"),
    path.resolve(__dirname, "..", "..", "..", "data"),
    path.resolve(process.cwd(), "..", "data"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[1];
}

const DATA_DIR = dataDir();
const USERS_PATH = path.join(DATA_DIR, "users.json");
const TMP_PATH = path.join(DATA_DIR, "users.tmp");

let writeQueue: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(
    async () => fn(),
    async () => fn()
  );
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function readAll(): UsersFile {
  if (!fs.existsSync(USERS_PATH)) return { users: [], resetTokens: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(USERS_PATH, "utf8"));
    return {
      users: (raw.users ?? []).map((u: unknown) => userSchema.parse(u)),
      resetTokens: raw.resetTokens ?? [],
    };
  } catch (err) {
    // G.6: corrupt store gets backed up and starts clean instead of crashing.
    try {
      fs.copyFileSync(USERS_PATH, USERS_PATH + ".bak");
    } catch {
      /* nothing to copy */
    }
    logger.error("Corrupt user store, starting clean", err);
    return { users: [], resetTokens: [] };
  }
}

function writeAll(data: UsersFile): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TMP_PATH, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(TMP_PATH, USERS_PATH);
}

export function publicUser(u: User): {
  id: string;
  name: string;
  email: string;
  role: Role;
  institution: string;
  createdAt: string;
} {
  return { id: u.id, name: u.name, email: u.email, role: u.role, institution: u.institution ?? "", createdAt: u.createdAt };
}

export const users = {
  async byEmail(email: string): Promise<User | null> {
    const needle = email.trim().toLowerCase();
    return readAll().users.find((u) => u.email === needle) ?? null;
  },

  async byId(id: string): Promise<User | null> {
    return readAll().users.find((u) => u.id === id) ?? null;
  },

  async count(): Promise<number> {
    return readAll().users.length;
  },

  async create(
    name: string,
    email: string,
    password: string,
    role: Role = "TEACHER",
    institution = ""
  ): Promise<User> {
    const hash = await bcrypt.hash(password, 12);
    const user: User = {
      id: `user_${randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hash,
      role,
      institution: institution.trim().slice(0, 120),
      createdAt: new Date().toISOString(),
    };
    await withLock(() => {
      const all = readAll();
      if (all.users.some((u) => u.email === user.email)) {
        throw new Error("An account with this email already exists");
      }
      all.users.push(user);
      writeAll(all);
    });
    return user;
  },

  async verifyPassword(id: string, password: string): Promise<boolean> {
    const u = readAll().users.find((x) => x.id === id);
    if (!u) return false;
    return bcrypt.compare(password, u.passwordHash);
  },

  async updateProfile(id: string, name: string, institution?: string): Promise<User | null> {
    return withLock(() => {
      const all = readAll();
      const u = all.users.find((x) => x.id === id);
      if (!u) return null;
      u.name = name.trim();
      if (institution !== undefined) u.institution = institution.trim().slice(0, 120);
      writeAll(all);
      return u;
    });
  },

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    withLock(() => {
      const all = readAll();
      const u = all.users.find((x) => x.id === id);
      if (!u) return;
      u.passwordHash = passwordHash;
      writeAll(all);
    });
  },

  async remove(id: string): Promise<void> {
    withLock(() => {
      const all = readAll();
      writeAll({
        users: all.users.filter((u) => u.id !== id),
        resetTokens: all.resetTokens.filter((t) => t.userId !== id),
      });
    });
  },

  // ---- password reset tokens (stored hashed, single use, 1h) ----

  async createResetToken(userId: string): Promise<string> {
    const { randomBytes } = await import("node:crypto");
    const token = randomBytes(32).toString("hex");
    const tokenHash = await bcrypt.hash(token, 8);
    await withLock(() => {
      const all = readAll();
      const cutoff = Date.now() - 3600_000;
      all.resetTokens = all.resetTokens.filter((t) => t.expiresAt > cutoff && !t.used);
      all.resetTokens.push({ tokenHash, userId, expiresAt: Date.now() + 3600_000, used: false });
      writeAll(all);
    });
    return token;
  },

  async consumeResetToken(token: string): Promise<string | null> {
    return withLock(async () => {
      const all = readAll();
      const now = Date.now();
      const entry = all.resetTokens.find(
        (t) => !t.used && t.expiresAt > now && bcrypt.compareSync(token, t.tokenHash)
      );
      if (!entry) return null;
      entry.used = true;
      writeAll(all);
      return entry.userId;
    });
  },
};
