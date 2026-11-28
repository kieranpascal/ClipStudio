import type Database from "better-sqlite3";
import { sqlite as defaultSqlite } from "./client";
import { SCHEMA_DDL_STATEMENTS } from "./ddl";
import { applyPhase6Migrations } from "./migrationsPhase6";
import { applyPhase7Migrations } from "./migrationsPhase7";
import { applyPhase9aMigrations } from "./migrationsPhase9a";
import { applyPhase9b5Migrations } from "./migrationsPhase9b5";
import { applyPhase10aMigrations } from "./migrationsPhase10a";
import { applyPhase10bMigrations } from "./migrationsPhase10b";
import { applyPhase10bStudioMigrations } from "./migrationsPhase10bStudio";
import { applyPhase10cMigrations } from "./migrationsPhase10c";
import { applyPhase10dMigrations } from "./migrationsPhase10d";
import { applyPhase10eMigrations } from "./migrationsPhase10e";

export function runMigrations(sqliteInstance: Database.Database = defaultSqlite): {
  migrationId: string;
  newlyApplied: boolean;
} {
  const migrationId = "0001_v2_initial_22_table_schema";
  const now = new Date().toISOString();

  const apply = sqliteInstance.transaction(() => {
    for (const stmt of SCHEMA_DDL_STATEMENTS) {
      sqliteInstance.prepare(stmt).run();
    }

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

  const newlyApplied = apply();
  applyPhase6Migrations(sqliteInstance);
  applyPhase7Migrations(sqliteInstance);
  applyPhase9aMigrations(sqliteInstance);
  applyPhase9b5Migrations(sqliteInstance);
  applyPhase10aMigrations(sqliteInstance);
  applyPhase10bMigrations(sqliteInstance);
  applyPhase10bStudioMigrations(sqliteInstance);
  applyPhase10cMigrations(sqliteInstance);
  applyPhase10dMigrations(sqliteInstance);
  applyPhase10eMigrations(sqliteInstance);
  return { migrationId, newlyApplied };
}
