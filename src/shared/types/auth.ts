import type { DashboardDensity, DashboardLens, StudioUiMode, ThemeMode } from "./common";

export type UserRole = "owner" | "editor";

export type SessionScope = "browser" | "mcp" | "worker";

export type AuditActor =
  | "user"
  | "copilot"
  | "mission"
  | "remote_bot"
  | "mcp"
  | "scheduler";

export type AuditStatus =
  | "executed"
  | "awaiting_approval"
  | "approved"
  | "rejected"
  | "failed";

export interface UserPreferences {
  defaultLens: DashboardLens;
  defaultDashboardLens: DashboardLens;
  dashboardDensity: DashboardDensity;
  uiMode: StudioUiMode;
  theme: ThemeMode;
}

export interface AuthUserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  preferences: UserPreferences;
  createdAt: string;
}

export interface SecretVaultSummary {
  keyName: string;
  maskedPreview: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actor: AuditActor;
  action: string;
  entityType: string | null;
  entityId: string | null;
  status: AuditStatus;
  details: Record<string, unknown> | null;
  createdAt: string;
}
