import type Database from "better-sqlite3";

export function applyPhase10bStudioMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0008_phase10b_studio_academy_pitch";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS ugc_creative_packs (
          id TEXT PRIMARY KEY,
          clip_id TEXT,
          brand_name TEXT NOT NULL,
          target_platform TEXT NOT NULL DEFAULT 'TikTok',
          review_token TEXT NOT NULL UNIQUE,
          hooks_json TEXT,
          bodies_json TEXT,
          ctas_json TEXT,
          usage_rights_days INTEGER NOT NULL DEFAULT 90,
          whitelisting_fee_usd REAL NOT NULL DEFAULT 350,
          buyout_total_usd REAL NOT NULL DEFAULT 1500,
          expires_at TEXT NOT NULL,
          client_status TEXT NOT NULL DEFAULT 'pending_review',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_ugc_creative_packs_expires ON ugc_creative_packs(expires_at)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS academy_guide_progress (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          feature_id TEXT NOT NULL,
          completed_steps_json TEXT,
          status TEXT NOT NULL DEFAULT 'not_started',
          last_visited_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_academy_guide_user_feature ON academy_guide_progress(user_id, feature_id)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS pitch_deck_custom_slides (
          id TEXT PRIMARY KEY,
          slide_key TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL,
          subtitle TEXT NOT NULL,
          category TEXT NOT NULL,
          body_markdown TEXT NOT NULL,
          visual_key TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          enabled INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL
        )`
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
