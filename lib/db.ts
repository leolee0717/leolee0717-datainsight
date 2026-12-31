import { Pool } from "pg";

const globalForPg = globalThis as unknown as { reportPool?: Pool; reportsTableReady?: Promise<void> };
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  if (!globalForPg.reportPool) {
    globalForPg.reportPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    });
  }
  return globalForPg.reportPool;
}

async function migrateReportsTable() {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS datainsight_reports (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size BIGINT NOT NULL,
      file_data BYTEA NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      industry TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      publisher TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      report_type TEXT NOT NULL DEFAULT '',
      published_date DATE,
      cover_data BYTEA,
      cover_mime_type TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await getPool().query(`
    ALTER TABLE datainsight_reports
      ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
      ADD COLUMN IF NOT EXISTS industry TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS publisher TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS author TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS report_type TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS published_date DATE,
      ADD COLUMN IF NOT EXISTS cover_data BYTEA,
      ADD COLUMN IF NOT EXISTS cover_mime_type TEXT
  `);
}

export function ensureReportsTable() {
  if (!globalForPg.reportsTableReady) {
    globalForPg.reportsTableReady = migrateReportsTable().catch(error => {
      globalForPg.reportsTableReady = undefined;
      throw error;
    });
  }
  return globalForPg.reportsTableReady;
}
