import type Database from "better-sqlite3";

export function applyPhase10eMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0011_phase10e_omnibus_learning";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS distribution_providers (
          id TEXT PRIMARY KEY,
          provider_type TEXT NOT NULL,
          label TEXT NOT NULL,
          base_url TEXT NOT NULL,
          secret_key_ref TEXT,
          connected_channels_json TEXT,
          active INTEGER NOT NULL DEFAULT 1,
          last_health_check_at TEXT,
          last_status TEXT NOT NULL DEFAULT 'unverified',
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_distribution_providers_type
         ON distribution_providers(provider_type, active)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS ingestion_sources (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          connector_type TEXT NOT NULL,
          url_or_query TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'creator-economy',
          niche TEXT NOT NULL DEFAULT 'tech-ai',
          active INTEGER NOT NULL DEFAULT 1,
          signals_ingested_count INTEGER NOT NULL DEFAULT 0,
          clips_spawned_count INTEGER NOT NULL DEFAULT 0,
          attributed_revenue_usd REAL NOT NULL DEFAULT 0,
          roi_score REAL NOT NULL DEFAULT 0,
          last_fetched_at TEXT,
          last_error TEXT,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_ingestion_sources_active
         ON ingestion_sources(active, connector_type)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS narrative_clusters (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          normalized_topic_key TEXT NOT NULL UNIQUE,
          source_count INTEGER NOT NULL DEFAULT 1,
          platforms_json TEXT,
          signal_ids_json TEXT,
          velocity_score REAL NOT NULL DEFAULT 0,
          convergence_badge TEXT NOT NULL DEFAULT 'single_source',
          first_seen_at TEXT NOT NULL,
          last_seen_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_narrative_clusters_badge
         ON narrative_clusters(convergence_badge, velocity_score)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS policy_radar_alerts (
          id TEXT PRIMARY KEY,
          platform TEXT NOT NULL,
          title TEXT NOT NULL,
          summary TEXT NOT NULL,
          severity TEXT NOT NULL DEFAULT 'info',
          source_url TEXT NOT NULL,
          proposed_compliance_patch_json TEXT,
          status TEXT NOT NULL DEFAULT 'unread',
          detected_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_policy_radar_status
         ON policy_radar_alerts(status, severity, detected_at)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS intelligence_briefings (
          id TEXT PRIMARY KEY,
          cadence TEXT NOT NULL DEFAULT 'daily',
          title TEXT NOT NULL,
          markdown_content TEXT NOT NULL,
          export_path TEXT NOT NULL,
          audio_asset_id TEXT,
          highlights_json TEXT,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_intelligence_briefings_created
         ON intelligence_briefings(created_at)`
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
