import type Database from "better-sqlite3";

function ensureColumn(
  sqliteInstance: Database.Database,
  table: string,
  column: string,
  definition: string
): void {
  const cols = sqliteInstance
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;
  if (cols.some((c) => c.name === column)) return;
  sqliteInstance.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();
}

export function applyPhase9b5Migrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0005_phase9b5_autonomous_revenue";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS daemon_runs (
          id TEXT PRIMARY KEY,
          trigger_source TEXT NOT NULL DEFAULT 'manual',
          status TEXT NOT NULL DEFAULT 'completed',
          selected_play_json TEXT,
          created_entities_json TEXT,
          persona_score REAL,
          compliance_score REAL,
          est_cloud_cost_usd REAL NOT NULL DEFAULT 0,
          summary TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS dm_triggers (
          id TEXT PRIMARY KEY,
          keyword TEXT NOT NULL,
          match_mode TEXT NOT NULL DEFAULT 'contains',
          clip_id TEXT,
          linked_landing_page_id TEXT,
          linked_offer_id TEXT,
          dm_opening_message TEXT NOT NULL,
          dm_followup_message TEXT,
          active INTEGER NOT NULL DEFAULT 1,
          trigger_count INTEGER NOT NULL DEFAULT 0,
          conversion_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS lead_magnets (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL,
          format TEXT NOT NULL DEFAULT 'cheat_sheet',
          niche TEXT,
          linked_offer_id TEXT,
          linked_clip_id TEXT,
          summary TEXT NOT NULL,
          sections_json TEXT,
          cta_headline TEXT NOT NULL,
          cta_url TEXT,
          disclosure_text TEXT NOT NULL,
          views_count INTEGER NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS ugc_packs (
          id TEXT PRIMARY KEY,
          token TEXT NOT NULL UNIQUE,
          brand_name TEXT NOT NULL,
          niche TEXT,
          product_name TEXT NOT NULL,
          linked_offer_id TEXT,
          hooks_json TEXT,
          bodies_json TEXT,
          ctas_json TEXT,
          base_rate_usd REAL NOT NULL DEFAULT 750,
          usage_rights_pct REAL NOT NULL DEFAULT 35,
          exclusivity_pct REAL NOT NULL DEFAULT 50,
          buyout_usd REAL NOT NULL DEFAULT 1388,
          usage_rights_expires_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'shared',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    ensureColumn(sqliteInstance, "cloaked_links", "fallback_offer_id", "TEXT");
    ensureColumn(sqliteInstance, "cloaked_links", "fallback_url", "TEXT");
    ensureColumn(sqliteInstance, "cloaked_links", "geo_routing_json", "TEXT");
    ensureColumn(sqliteInstance, "cloaked_links", "device_routing_json", "TEXT");
    ensureColumn(
      sqliteInstance,
      "cloaked_links",
      "failover_active",
      "INTEGER NOT NULL DEFAULT 0"
    );
    ensureColumn(sqliteInstance, "cloaked_links", "failover_reason", "TEXT");

    sqliteInstance
      .prepare(`CREATE INDEX IF NOT EXISTS idx_daemon_runs_created ON daemon_runs(created_at)`)
      .run();
    sqliteInstance
      .prepare(`CREATE INDEX IF NOT EXISTS idx_dm_triggers_keyword ON dm_triggers(keyword)`)
      .run();
    sqliteInstance
      .prepare(`CREATE INDEX IF NOT EXISTS idx_lead_magnets_slug ON lead_magnets(slug)`)
      .run();
    sqliteInstance
      .prepare(`CREATE INDEX IF NOT EXISTS idx_ugc_packs_token ON ugc_packs(token)`)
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
