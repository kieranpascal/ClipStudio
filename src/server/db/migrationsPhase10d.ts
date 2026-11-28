import type Database from "better-sqlite3";

export function applyPhase10dMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0010_phase10d_fleet_margin_ops";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS geo_fleet_deployments (
          id TEXT PRIMARY KEY,
          source_clip_id TEXT NOT NULL,
          localized_clip_id TEXT NOT NULL,
          target_locale TEXT NOT NULL,
          fleet_channel_id TEXT NOT NULL,
          localized_go_slug TEXT,
          wave_cascade_id TEXT,
          status TEXT NOT NULL DEFAULT 'queued',
          est_local_cpm_usd REAL NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_geo_fleet_deployments_source
         ON geo_fleet_deployments(source_clip_id, created_at)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_geo_fleet_deployments_channel
         ON geo_fleet_deployments(fleet_channel_id)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS pocket_ceo_approval_tokens (
          id TEXT PRIMARY KEY,
          token_code TEXT NOT NULL UNIQUE,
          approval_gate_id TEXT NOT NULL,
          command_text TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          expires_at TEXT NOT NULL,
          resolved_at TEXT,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_pocket_ceo_tokens_code
         ON pocket_ceo_approval_tokens(token_code)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_pocket_ceo_tokens_gate
         ON pocket_ceo_approval_tokens(approval_gate_id, status)`
      )
      .run();

    const existing = sqliteInstance
      .prepare("SELECT id FROM _schema_migrations WHERE id = ?")
      .get(migrationId) as { id: string } | undefined;

    if (!existing) {
      sqliteInstance
        .prepare("INSERT INTO _schema_migrations (id, applied_at) VALUES (?, ?)")
        .run(migrationId, now);
      return true;
    }
    return false;
  });

  return apply();
}
