// Shared Neon helper for the Vercel functions.
const { neon } = require('@neondatabase/serverless');

let sql;
function getSql() {
  if (sql) return sql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  sql = neon(url);
  return sql;
}

async function ensureTable() {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS teams (
      id BIGSERIAL PRIMARY KEY,
      team_name TEXT NOT NULL,
      leader_name TEXT NOT NULL,
      leader_email TEXT NOT NULL,
      college TEXT NOT NULL,
      phone TEXT NOT NULL,
      domain TEXT NOT NULL,
      members JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Phase II payment + check-in columns (safe on an existing table)
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS txn_ref TEXT`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS checkin_code TEXT`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS checkin_sent_at TIMESTAMPTZ`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS fee_amount INTEGER`;
  await sql`
    CREATE TABLE IF NOT EXISTS updates (
      id BIGSERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}

module.exports = { getSql, ensureTable };
