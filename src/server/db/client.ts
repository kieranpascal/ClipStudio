import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export type ClipStudioDb = BetterSQLite3Database<typeof schema>;

export interface DbConnectionBundle {
  sqlite: Database.Database;
  db: ClipStudioDb;
  dbPath: string;
}

export function resolveDbPath(customPath?: string): string {
  return (
    customPath ||
    process.env.CLIPSTUDIO_DB_PATH ||
    path.join(process.cwd(), "data", "clipstudio.db")
  );
}

export function createDbClient(customPath?: string): DbConnectionBundle {
  const dbPath = resolveDbPath(customPath);
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  const db = drizzle(sqlite, { schema });
  return { sqlite, db, dbPath };
}

const defaultBundle = createDbClient();

export const sqlite = defaultBundle.sqlite;
export const db = defaultBundle.db;
export const dbPath = defaultBundle.dbPath;

export function resolveDataDir(customDbPath?: string): string {
  const targetDbPath = customDbPath || dbPath;
  return targetDbPath === ":memory:"
    ? path.join(process.cwd(), "data")
    : path.dirname(path.resolve(targetDbPath));
}

export function isWalEnabled(sqliteInstance: Database.Database = sqlite): boolean {
  const row = sqliteInstance.pragma("journal_mode", { simple: true });
  return String(row).toLowerCase() === "wal";
}

export function closeDb(sqliteInstance: Database.Database = sqlite): void {
  if (sqliteInstance.open) {
    sqliteInstance.close();
  }
}
