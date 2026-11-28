import type Database from "better-sqlite3";

export function applyPhase10aMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0006_phase10a_intel_psychoacoustics";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS rival_monetization_profiles (
          id TEXT PRIMARY KEY,
          signal_id TEXT,
          competitor_handle TEXT NOT NULL,
          platform TEXT NOT NULL,
          monetization_channels_json TEXT,
          detected_dm_keywords_json TEXT,
          sponsor_brands_json TEXT,
          est_revenue_model TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS studio_telemetry_scans (
          id TEXT PRIMARY KEY,
          clip_id TEXT NOT NULL,
          asset_id TEXT,
          silence_zones_json TEXT,
          scene_cut_timestamps_json TEXT,
          dead_zone_cut_list_json TEXT,
          first_frame_contrast_score REAL NOT NULL DEFAULT 0,
          first_frame_legibility_verdict TEXT NOT NULL,
          pacing_score INTEGER NOT NULL DEFAULT 0,
          scanned_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_rival_monetization_created ON rival_monetization_profiles(created_at)`
      )
      .run();
    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_studio_telemetry_clip ON studio_telemetry_scans(clip_id, scanned_at)`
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
