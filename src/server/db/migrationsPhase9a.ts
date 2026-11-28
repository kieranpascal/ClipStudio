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

export function applyPhase9aMigrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0004_phase9a_studio_variants_tags";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    ensureColumn(sqliteInstance, "clips", "parent_clip_id", "TEXT");
    ensureColumn(sqliteInstance, "clips", "variant_label", "TEXT");
    ensureColumn(sqliteInstance, "clips", "tags_json", "TEXT");

    sqliteInstance
      .prepare(`CREATE INDEX IF NOT EXISTS idx_clips_parent ON clips(parent_clip_id)`)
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
