import type Database from "better-sqlite3";

export function applyPhase10bMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0007_phase10b_quant_fleet_ops";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS offer_ladders (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          primary_offer_id TEXT NOT NULL,
          downsell_offer_id TEXT NOT NULL,
          upsell_offer_id TEXT,
          linked_sequence_id TEXT,
          no_click_pivot_days INTEGER NOT NULL DEFAULT 4,
          active INTEGER NOT NULL DEFAULT 1,
          pivots_triggered_count INTEGER NOT NULL DEFAULT 0,
          recovered_revenue_usd REAL NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS contextual_bandit_slices (
          id TEXT PRIMARY KEY,
          experiment_id TEXT NOT NULL,
          arm_id TEXT NOT NULL,
          context_key TEXT NOT NULL,
          platform TEXT NOT NULL,
          geo_country TEXT NOT NULL,
          device_type TEXT NOT NULL,
          exposures INTEGER NOT NULL DEFAULT 0,
          conversions INTEGER NOT NULL DEFAULT 0,
          revenue_usd REAL NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_contextual_bandit_unique ON contextual_bandit_slices(experiment_id, arm_id, context_key)`
      )
      .run();
    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_contextual_bandit_exp ON contextual_bandit_slices(experiment_id, context_key)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS wave_cascades (
          id TEXT PRIMARY KEY,
          clip_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft',
          trial_platform TEXT NOT NULL DEFAULT 'Instagram Reels',
          evaluation_hours INTEGER NOT NULL DEFAULT 4,
          velocity_threshold_score REAL NOT NULL DEFAULT 60,
          current_wave_index INTEGER NOT NULL DEFAULT 0,
          waves_json TEXT,
          uniqueness_mutator_enabled INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_wave_cascades_clip ON wave_cascades(clip_id, updated_at)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS channel_health_snapshots (
          id TEXT PRIMARY KEY,
          channel_id TEXT NOT NULL,
          platform TEXT NOT NULL,
          rolling_avg_views REAL NOT NULL DEFAULT 0,
          latest_clip_views REAL NOT NULL DEFAULT 0,
          floor_drop_pct REAL NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'healthy',
          auto_throttle_factor REAL NOT NULL DEFAULT 1.0,
          recommended_action TEXT NOT NULL,
          checked_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_channel_health_channel ON channel_health_snapshots(channel_id, checked_at)`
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
