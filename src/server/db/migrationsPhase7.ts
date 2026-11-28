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

export function applyPhase7Migrations(sqliteInstance: Database.Database): boolean {
  const migrationId = "0003_phase7_experiments_analytics";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    ensureColumn(sqliteInstance, "experiments", "scope", "TEXT");
    ensureColumn(sqliteInstance, "experiments", "target_entity_type", "TEXT");
    ensureColumn(sqliteInstance, "experiments", "target_entity_id", "TEXT");
    ensureColumn(
      sqliteInstance,
      "experiments",
      "min_sample_size",
      "INTEGER NOT NULL DEFAULT 30"
    );
    ensureColumn(
      sqliteInstance,
      "experiments",
      "min_exploration_floor",
      "REAL NOT NULL DEFAULT 5.0"
    );
    ensureColumn(sqliteInstance, "experiments", "updated_at", "TEXT");

    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_experiment_arms_exp ON experiment_arms(experiment_id)`
      )
      .run();
    sqliteInstance
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_attribution_events_exp ON attribution_events(experiment_id, arm_id, occurred_at)`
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
