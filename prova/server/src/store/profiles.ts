import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { logger } from "../utils/logger.js";

// Student profiles (Part 2): one student account can keep several solver
// identities. Each profile tracks its own attempts (via Attempt.profileId),
// its own code drafts, and its own editor and browse preferences. Same
// atomic-write JSON store pattern as the other stores.

export const PROFILE_COLORS = [
  "#1877F2",
  "#1E7D46",
  "#B97E10",
  "#C93A3A",
  "#7A5AF8",
  "#0F766E",
  "#B91C1C",
  "#475569",
] as const;

export const editorPrefsSchema = z.object({
  fontSize: z.number().min(12).max(18).default(13.5),
  minimap: z.boolean().default(true),
  wordWrap: z.boolean().default(false),
});

export const profileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string().min(2).max(40),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#1877F2"),
  defaultLanguage: z.string().default("Python"),
  preferredDifficulty: z.enum(["Any", "Easy", "Medium", "Hard"]).default("Any"),
  editorPrefs: editorPrefsSchema.default({ fontSize: 13.5, minimap: true, wordWrap: false }),
  createdAt: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;
export type EditorPrefs = z.infer<typeof editorPrefsSchema>;

export const draftSchema = z.object({
  profileId: z.string(),
  taskId: z.string(),
  code: z.string().max(50 * 1024),
  updatedAt: z.string(),
});
export type Draft = z.infer<typeof draftSchema>;

interface ProfilesFile {
  profiles: Profile[];
  drafts: Draft[];
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function dataDir(): string {
  return path.join(__dirname, "..", "..", "..", "data");
}

function filePath(): string {
  return path.join(dataDir(), "profiles.json");
}

let writeLock: Promise<void> = Promise.resolve();

function readAll(): ProfilesFile {
  try {
    const raw = fs.readFileSync(filePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<ProfilesFile>;
    const profiles = (parsed.profiles ?? [])
      .map((p) => profileSchema.safeParse(p))
      .filter((r) => r.success)
      .map((r) => (r as { data: Profile }).data);
    const drafts = (parsed.drafts ?? [])
      .map((d) => draftSchema.safeParse(d))
      .filter((r) => r.success)
      .map((r) => (r as { data: Draft }).data);
    return { profiles, drafts };
  } catch {
    return { profiles: [], drafts: [] };
  }
}

function writeAll(data: ProfilesFile): Promise<void> {
  const run = writeLock.then(() => {
    const dir = dataDir();
    fs.mkdirSync(dir, { recursive: true });
    const tmp = filePath() + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, filePath());
  });
  writeLock = run.catch((err) => logger.warn("profiles store write failed", err));
  return run;
}

export const profileStore = {
  listByUser(userId: string): Profile[] {
    return readAll()
      .profiles.filter((p) => p.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  byId(id: string): Profile | null {
    return readAll().profiles.find((p) => p.id === id) ?? null;
  },

  async create(input: {
    userId: string;
    name: string;
    color?: string;
    defaultLanguage?: string;
    preferredDifficulty?: Profile["preferredDifficulty"];
    editorPrefs?: Partial<EditorPrefs>;
  }): Promise<Profile> {
    const data = readAll();
    const profile: Profile = profileSchema.parse({
      id: `prof_${randomUUID().slice(0, 8)}`,
      userId: input.userId,
      name: input.name,
      color: input.color ?? "#1877F2",
      defaultLanguage: input.defaultLanguage ?? "Python",
      preferredDifficulty: input.preferredDifficulty ?? "Any",
      editorPrefs: { fontSize: 13.5, minimap: true, wordWrap: false, ...input.editorPrefs },
      createdAt: new Date().toISOString(),
    });
    data.profiles.push(profile);
    await writeAll(data);
    return profile;
  },

  async update(
    id: string,
    userId: string,
    patch: Partial<Omit<Profile, "id" | "userId" | "createdAt" | "editorPrefs">> & {
      editorPrefs?: Partial<EditorPrefs>;
    }
  ): Promise<Profile | null> {
    const data = readAll();
    const idx = data.profiles.findIndex((p) => p.id === id && p.userId === userId);
    if (idx === -1) return null;
    const current = data.profiles[idx];
    const merged = profileSchema.parse({
      ...current,
      ...patch,
      editorPrefs: { ...current.editorPrefs, ...(patch.editorPrefs ?? {}) },
    });
    data.profiles[idx] = merged;
    await writeAll(data);
    return merged;
  },

  async remove(id: string, userId: string): Promise<boolean> {
    const data = readAll();
    const before = data.profiles.length;
    data.profiles = data.profiles.filter((p) => !(p.id === id && p.userId === userId));
    if (data.profiles.length === before) return false;
    data.drafts = data.drafts.filter((d) => d.profileId !== id);
    await writeAll(data);
    return true;
  },

  getDraft(profileId: string, taskId: string): Draft | null {
    return readAll().drafts.find((d) => d.profileId === profileId && d.taskId === taskId) ?? null;
  },

  async saveDraft(profileId: string, taskId: string, code: string): Promise<Draft> {
    const data = readAll();
    const existing = data.drafts.find((d) => d.profileId === profileId && d.taskId === taskId);
    const draft: Draft = { profileId, taskId, code, updatedAt: new Date().toISOString() };
    if (existing) {
      Object.assign(existing, draft);
    } else {
      data.drafts.push(draft);
    }
    await writeAll(data);
    return draft;
  },

  async removeWhereOwner(userId: string): Promise<void> {
    const data = readAll();
    const ids = new Set(data.profiles.filter((p) => p.userId === userId).map((p) => p.id));
    if (ids.size === 0) return;
    data.profiles = data.profiles.filter((p) => !ids.has(p.id));
    data.drafts = data.drafts.filter((d) => !ids.has(d.profileId));
    await writeAll(data);
  },
};
