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

export function applyPhase6Migrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0002_phase6_monetization_funnels";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    sqliteInstance
      .prepare(
        `CREATE TABLE IF NOT EXISTS clipping_bounties (
          id TEXT PRIMARY KEY,
          brand_name TEXT NOT NULL,
          platform TEXT NOT NULL DEFAULT 'TikTok',
          cpm_rate_usd REAL NOT NULL DEFAULT 1.5,
          total_budget_usd REAL NOT NULL DEFAULT 5000,
          max_payout_per_clip_usd REAL NOT NULL DEFAULT 500,
          required_hashtags_or_logo TEXT,
          compliance_rules TEXT,
          submitted_clip_urls_json TEXT,
          verified_views INTEGER NOT NULL DEFAULT 0,
          earned_usd REAL NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'active',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      )
      .run();

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_clipping_bounties_status ON clipping_bounties(status, updated_at DESC)`
      )
      .run();

    ensureColumn(sqliteInstance, "affiliate_offers", "commerce_meta_json", "TEXT");
    ensureColumn(sqliteInstance, "cloaked_links", "click_count", "INTEGER NOT NULL DEFAULT 0");
    ensureColumn(sqliteInstance, "email_steps", "cta_link_slug", "TEXT");
    ensureColumn(sqliteInstance, "email_steps", "active", "INTEGER NOT NULL DEFAULT 1");
    ensureColumn(sqliteInstance, "email_deliveries", "subject", "TEXT");
    ensureColumn(sqliteInstance, "email_deliveries", "recipient_email", "TEXT");
    ensureColumn(sqliteInstance, "email_deliveries", "rendered_text", "TEXT");
    ensureColumn(sqliteInstance, "email_deliveries", "error_message", "TEXT");
    ensureColumn(sqliteInstance, "email_deliveries", "created_at", "TEXT");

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
