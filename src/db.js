import pg from 'pg';
import { cfg } from './config.js';
import { log } from './util.js';

export const pool = new pg.Pool({ connectionString: cfg.dbUrl, max: 8, connectionTimeoutMillis: 5000 });
pool.on('error', (e) => log('db.pool_error', { code: e.code }));
export const q = async (text, args = []) => (await pool.query(text, args)).rows;
export const one = async (text, args) => (await q(text, args))[0] || null;

export async function migrate() {
  await pool.query(`
  CREATE TABLE IF NOT EXISTS accounts(
    id text PRIMARY KEY, key_hash text UNIQUE NOT NULL, email text, plan text NOT NULL DEFAULT 'free',
    stripe_customer text, stripe_sub text UNIQUE, sub_status text, period_end timestamptz, cancel_at_end boolean NOT NULL DEFAULT false,
    lang text NOT NULL DEFAULT 'en', source text, internal boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), seen_at timestamptz NOT NULL DEFAULT now());
  CREATE INDEX IF NOT EXISTS accounts_email ON accounts(lower(email));
  CREATE TABLE IF NOT EXISTS acceptances(
    account_id text NOT NULL, terms text NOT NULL, dpa text NOT NULL,
    business boolean NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id, terms, dpa));
  CREATE TABLE IF NOT EXISTS gates(
    id text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    hook_hash text UNIQUE NOT NULL, hook_enc text NOT NULL, sign_enc text NOT NULL, name text NOT NULL, icp text NOT NULL,
    dest_enc text, hubspot_enc text, hot real NOT NULL DEFAULT 0.7, junk real NOT NULL DEFAULT 0.8,
    created_at timestamptz NOT NULL DEFAULT now());
  CREATE INDEX IF NOT EXISTS gates_account ON gates(account_id);
  CREATE TABLE IF NOT EXISTS usage(account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    month text NOT NULL, n integer NOT NULL DEFAULT 0, PRIMARY KEY(account_id, month));
  CREATE TABLE IF NOT EXISTS decisions(
    id text PRIMARY KEY, gate_id text NOT NULL REFERENCES gates(id) ON DELETE CASCADE, at timestamptz NOT NULL DEFAULT now(),
    route text NOT NULL, fit real, intent real, junk real, kind text, ms integer, delivery text);
  CREATE INDEX IF NOT EXISTS decisions_gate ON decisions(gate_id, at DESC);
  CREATE TABLE IF NOT EXISTS login_tokens(hash text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires timestamptz NOT NULL);
  CREATE TABLE IF NOT EXISTS funnel(day date NOT NULL, event text NOT NULL, lang text NOT NULL, source text NOT NULL,
    n integer NOT NULL DEFAULT 0, PRIMARY KEY(day, event, lang, source));
  `);
}
export async function cleanup() {
  await q(`DELETE FROM decisions WHERE at < now() - interval '30 days'`);
  await q(`DELETE FROM login_tokens WHERE expires < now()`);
  await q(`DELETE FROM accounts WHERE plan='free' AND stripe_sub IS NULL AND seen_at < now() - interval '90 days'`);
  await q(`DELETE FROM usage WHERE month < to_char(now() - interval '13 months','YYYY-MM')`);
}
export const month = () => new Date().toISOString().slice(0, 7);

/** Counts one lead if the plan still has room. */
export async function takeQuota(accountId, limit) {
  const r = await one(`INSERT INTO usage(account_id, month, n) VALUES($1,$2,1)
    ON CONFLICT(account_id, month) DO UPDATE SET n = usage.n + 1 WHERE usage.n < $3 RETURNING n`, [accountId, month(), limit]);
  return r ? { ok: true, used: r.n } : { ok: false, used: limit };
}
export const refundQuota = (accountId) => q(`UPDATE usage SET n = greatest(n - 1, 0) WHERE account_id=$1 AND month=$2`, [accountId, month()]);
export const count = (event, lang, source) =>
  q(`INSERT INTO funnel(day,event,lang,source,n) VALUES(current_date,$1,$2,$3,1)
     ON CONFLICT(day,event,lang,source) DO UPDATE SET n = funnel.n + 1`, [event, lang, source || 'direct']).catch(() => log('funnel.error'));
