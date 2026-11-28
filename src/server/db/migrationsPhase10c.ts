import type Database from "better-sqlite3";

function ensureColumn(
  sqliteInstance: Database.Database,
  tableName: string,
  colName: string,
  colDef: string
): void {
  const cols = sqliteInstance
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === colName)) {
    sqliteInstance.prepare(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${colDef}`).run();
  }
}

export function applyPhase10cMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0009_phase10c_conversion_deepening";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS dm_trigger_variants (
          id TEXT PRIMARY KEY,
          trigger_id TEXT NOT NULL,
          label TEXT NOT NULL,
          dm_message_body TEXT NOT NULL,
          cta_path TEXT,
          exposures INTEGER NOT NULL DEFAULT 0,
          conversions INTEGER NOT NULL DEFAULT 0,
          revenue_usd REAL NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_dm_trigger_variants_trigger ON dm_trigger_variants(trigger_id)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS watchdog_probe_logs (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          target_url TEXT NOT NULL,
          http_status INTEGER,
          latency_ms INTEGER NOT NULL DEFAULT 0,
          health_verdict TEXT NOT NULL,
          auto_healed INTEGER NOT NULL DEFAULT 0,
          checked_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_watchdog_probe_logs_entity ON watchdog_probe_logs(entity_type, entity_id, checked_at)`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS upsell_trigger_events (
          id TEXT PRIMARY KEY,
          ladder_id TEXT NOT NULL,
          subscriber_id TEXT NOT NULL,
          trigger_event_type TEXT NOT NULL,
          routed_offer_id TEXT NOT NULL,
          delivery_id TEXT,
          status TEXT NOT NULL DEFAULT 'queued',
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_upsell_trigger_events_ladder ON upsell_trigger_events(ladder_id, created_at)`
      )
      .run();

    ensureColumn(sqliteInstance, "lead_magnets", "experiment_id", "TEXT");
    ensureColumn(sqliteInstance, "lead_magnets", "headline_variant_b", "TEXT");
    ensureColumn(sqliteInstance, "lead_magnets", "cta_variant_b", "TEXT");
    ensureColumn(sqliteInstance, "lead_magnets", "cta_clicks_count", "INTEGER NOT NULL DEFAULT 0");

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
