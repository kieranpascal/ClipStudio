import crypto from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import type {
  AuthUserProfile,
  SecretVaultSummary,
  SessionScope,
  UserPreferences,
  UserRole,
} from "../../../shared/types";
import { db as defaultDb, type ClipStudioDb } from "../../db/client";
import { secretsVault, sessions, users } from "../../db/schema";
import { writeAuditLog } from "./audit";
import {
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  maskSecret,
  verifyPassword,
} from "./crypto";

const DEFAULT_PREFERENCES: UserPreferences = {
  defaultLens: "command",
  defaultDashboardLens: "command",
  dashboardDensity: "comfortable",
  uiMode: "simple",
  theme: "dark",
};

const SESSION_DURATION_MS: Record<SessionScope, number> = {
  browser: 14 * 24 * 60 * 60 * 1000,
  mcp: 30 * 24 * 60 * 60 * 1000,
  worker: 30 * 24 * 60 * 60 * 1000,
};

function toUserProfile(row: typeof users.$inferSelect): AuthUserProfile {
  const stored = (row.preferencesJson || {}) as Partial<UserPreferences>;
  const resolvedLens =
    stored.defaultDashboardLens || stored.defaultLens || DEFAULT_PREFERENCES.defaultDashboardLens;

  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: (row.role as UserRole) || "owner",
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...stored,
      defaultLens: resolvedLens,
      defaultDashboardLens: resolvedLens,
    },
    createdAt: row.createdAt,
  };
}

export function hasAnyUsers(dbInstance: ClipStudioDb = defaultDb): boolean {
  const existing = dbInstance.select({ id: users.id }).from(users).limit(1).get();
  return Boolean(existing);
}

export function createSessionForUser(
  userId: string,
  scope: SessionScope = "browser",
  customTtlMs?: number,
  dbInstance: ClipStudioDb = defaultDb
): { token: string; expiresAt: string; sessionId: string } {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (customTtlMs ?? SESSION_DURATION_MS[scope])
  ).toISOString();
  const sessionId = `ses_${crypto.randomBytes(12).toString("hex")}`;

  dbInstance
    .insert(sessions)
    .values({
      id: sessionId,
      userId,
      tokenHash,
      scope,
      expiresAt,
      lastSeenAt: now.toISOString(),
      createdAt: now.toISOString(),
    })
    .run();

  return { token, expiresAt, sessionId };
}

export function registerUser(
  input: { email: string; displayName: string; password: string },
  dbInstance: ClipStudioDb = defaultDb
): { user: AuthUserProfile; token: string; expiresAt: string } {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = dbInstance
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .get();

  if (existing) {
    throw new Error("EMAIL_EXISTS");
  }

  const isFirst = !hasAnyUsers(dbInstance);
  const role: UserRole = isFirst ? "owner" : "editor";
  const { hash, salt } = hashPassword(input.password);
  const now = new Date().toISOString();
  const userId = `usr_${crypto.randomBytes(10).toString("hex")}`;

  dbInstance
    .insert(users)
    .values({
      id: userId,
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      role,
      passwordHash: hash,
      passwordSalt: salt,
      preferencesJson: DEFAULT_PREFERENCES,
      createdAt: now,
    })
    .run();

  const row = dbInstance.select().from(users).where(eq(users.id, userId)).get()!;
  const session = createSessionForUser(userId, "browser", undefined, dbInstance);

  writeAuditLog(
    {
      actor: "user",
      action: "auth_register",
      entityType: "user",
      entityId: userId,
      status: "executed",
      details: { email: normalizedEmail, role },
    },
    dbInstance
  );

  return {
    user: toUserProfile(row),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export function loginUser(
  input: { email: string; password: string },
  dbInstance: ClipStudioDb = defaultDb
): { user: AuthUserProfile; token: string; expiresAt: string } | null {
  const normalizedEmail = input.email.trim().toLowerCase();
  const row = dbInstance
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .get();

  if (!row || !verifyPassword(input.password, row.passwordHash, row.passwordSalt)) {
    return null;
  }

  const session = createSessionForUser(row.id, "browser", undefined, dbInstance);

  writeAuditLog(
    {
      actor: "user",
      action: "auth_login",
      entityType: "user",
      entityId: row.id,
      status: "executed",
      details: { email: normalizedEmail },
    },
    dbInstance
  );

  return {
    user: toUserProfile(row),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export function validateSessionToken(
  token: string,
  dbInstance: ClipStudioDb = defaultDb
): { user: AuthUserProfile; sessionId: string; scope: SessionScope } | null {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const nowIso = new Date().toISOString();

  const sessionRow = dbInstance
    .select()
    .from(sessions)
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, nowIso)))
    .get();

  if (!sessionRow) return null;

  const userRow = dbInstance
    .select()
    .from(users)
    .where(eq(users.id, sessionRow.userId))
    .get();

  if (!userRow) return null;

  dbInstance
    .update(sessions)
    .set({ lastSeenAt: nowIso })
    .where(eq(sessions.id, sessionRow.id))
    .run();

  return {
    user: toUserProfile(userRow),
    sessionId: sessionRow.id,
    scope: (sessionRow.scope as SessionScope) || "browser",
  };
}

export function revokeSessionToken(
  token: string,
  dbInstance: ClipStudioDb = defaultDb
): void {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  dbInstance.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
}

export function updateUserPreferences(
  userId: string,
  patch: Partial<UserPreferences>,
  dbInstance: ClipStudioDb = defaultDb
): AuthUserProfile {
  const row = dbInstance.select().from(users).where(eq(users.id, userId)).get();
  if (!row) throw new Error("USER_NOT_FOUND");

  const existing = (row.preferencesJson || {}) as Partial<UserPreferences>;
  const resolvedLens =
    patch.defaultDashboardLens ||
    patch.defaultLens ||
    existing.defaultDashboardLens ||
    existing.defaultLens ||
    DEFAULT_PREFERENCES.defaultDashboardLens;

  const nextPrefs: UserPreferences = {
    ...DEFAULT_PREFERENCES,
    ...existing,
    ...patch,
    defaultLens: resolvedLens,
    defaultDashboardLens: resolvedLens,
  };

  dbInstance
    .update(users)
    .set({ preferencesJson: nextPrefs })
    .where(eq(users.id, userId))
    .run();

  writeAuditLog(
    {
      actor: "user",
      action: "user_preferences_updated",
      entityType: "user",
      entityId: userId,
      status: "executed",
      details: {
        defaultDashboardLens: nextPrefs.defaultDashboardLens,
        dashboardDensity: nextPrefs.dashboardDensity,
        uiMode: nextPrefs.uiMode,
        theme: nextPrefs.theme,
      },
    },
    dbInstance
  );

  const updated = dbInstance.select().from(users).where(eq(users.id, userId)).get()!;
  return toUserProfile(updated);
}

export function listVaultSecrets(
  dbInstance: ClipStudioDb = defaultDb
): SecretVaultSummary[] {
  const rows = dbInstance
    .select({
      keyName: secretsVault.keyName,
      maskedPreview: secretsVault.maskedPreview,
      updatedAt: secretsVault.updatedAt,
    })
    .from(secretsVault)
    .orderBy(desc(secretsVault.updatedAt))
    .all();

  return rows;
}

export function upsertVaultSecret(
  keyName: string,
  plaintextValue: string,
  actorUserId?: string,
  dbInstance: ClipStudioDb = defaultDb
): SecretVaultSummary {
  const encrypted = encryptSecret(plaintextValue);
  const maskedPreview = maskSecret(plaintextValue);
  const now = new Date().toISOString();

  dbInstance
    .insert(secretsVault)
    .values({
      keyName,
      ciphertextB64: encrypted.ciphertextB64,
      ivB64: encrypted.ivB64,
      authTagB64: encrypted.authTagB64,
      maskedPreview,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: secretsVault.keyName,
      set: {
        ciphertextB64: encrypted.ciphertextB64,
        ivB64: encrypted.ivB64,
        authTagB64: encrypted.authTagB64,
        maskedPreview,
        updatedAt: now,
      },
    })
    .run();

  writeAuditLog(
    {
      actor: "user",
      action: "vault_secret_upserted",
      entityType: "secret",
      entityId: keyName,
      status: "executed",
      details: { userId: actorUserId ?? null, maskedPreview },
    },
    dbInstance
  );

  return { keyName, maskedPreview, updatedAt: now };
}

export function deleteVaultSecret(
  keyName: string,
  actorUserId?: string,
  dbInstance: ClipStudioDb = defaultDb
): boolean {
  const res = dbInstance
    .delete(secretsVault)
    .where(eq(secretsVault.keyName, keyName))
    .run();

  if (res.changes > 0) {
    writeAuditLog(
      {
        actor: "user",
        action: "vault_secret_deleted",
        entityType: "secret",
        entityId: keyName,
        status: "executed",
        details: { userId: actorUserId ?? null },
      },
      dbInstance
    );
    return true;
  }
  return false;
}

export function getDecryptedVaultSecret(
  keyName: string,
  dbInstance: ClipStudioDb = defaultDb
): string | null {
  const row = dbInstance
    .select()
    .from(secretsVault)
    .where(eq(secretsVault.keyName, keyName))
    .get();
  if (!row) return null;
  return decryptSecret({
    ciphertextB64: row.ciphertextB64,
    ivB64: row.ivB64,
    authTagB64: row.authTagB64,
  });
}
