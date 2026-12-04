import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import type { MaturityInstruction, Portfolio } from "@app/shared";

/**
 * Customer holdings (FDs, RDs, mutual funds) in the same SQLite file as the users table.
 * Every query is scoped by user_id: a customer can only ever read their own rows.
 * Amounts are whole rupees; dates are ISO yyyy-mm-dd.
 */
export type PortfolioStore = {
  forUser(userId: string): Portfolio;
  /** Inserts the demo holdings for this user only if they have none, so edits made in the DB survive restarts. */
  seedDemoPortfolioIfEmpty(userId: string, today?: Date): boolean;
  close(): void;
};

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS fixed_deposits (
    id                 TEXT PRIMARY KEY,
    user_id            TEXT NOT NULL,
    account_last4      TEXT NOT NULL CHECK (length(account_last4) = 4 AND account_last4 NOT GLOB '*[^0-9]*'),
    principal          INTEGER NOT NULL CHECK (principal > 0),
    rate_pct           REAL NOT NULL CHECK (rate_pct >= 0 AND rate_pct <= 100),
    maturity_date      TEXT NOT NULL CHECK (date(maturity_date) = maturity_date),
    instruction        TEXT NOT NULL CHECK (instruction IN ('auto_renew', 'pay_out', 'not_given')),
    interest_earned_fy INTEGER NOT NULL DEFAULT 0 CHECK (interest_earned_fy >= 0),
    created_at         TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS fixed_deposits_user ON fixed_deposits (user_id);

  CREATE TABLE IF NOT EXISTS recurring_deposits (
    id                 TEXT PRIMARY KEY,
    user_id            TEXT NOT NULL,
    account_last4      TEXT NOT NULL CHECK (length(account_last4) = 4 AND account_last4 NOT GLOB '*[^0-9]*'),
    monthly_instalment INTEGER NOT NULL CHECK (monthly_instalment > 0),
    rate_pct           REAL NOT NULL CHECK (rate_pct >= 0 AND rate_pct <= 100),
    instalments_paid   INTEGER NOT NULL CHECK (instalments_paid >= 0),
    instalments_total  INTEGER NOT NULL CHECK (instalments_total > 0),
    created_at         TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (instalments_paid <= instalments_total)
  );
  CREATE INDEX IF NOT EXISTS recurring_deposits_user ON recurring_deposits (user_id);

  CREATE TABLE IF NOT EXISTS mutual_fund_holdings (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL,
    fund_name     TEXT NOT NULL CHECK (length(fund_name) > 0),
    invested      INTEGER NOT NULL CHECK (invested >= 0),
    current_value INTEGER NOT NULL CHECK (current_value >= 0),
    monthly_sip   INTEGER NOT NULL DEFAULT 0 CHECK (monthly_sip >= 0),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS mutual_fund_holdings_user ON mutual_fund_holdings (user_id);
`;

type FdRow = {
  id: string;
  account_last4: string;
  principal: number;
  rate_pct: number;
  maturity_date: string;
  instruction: MaturityInstruction;
  interest_earned_fy: number;
};
type RdRow = {
  id: string;
  account_last4: string;
  monthly_instalment: number;
  rate_pct: number;
  instalments_paid: number;
  instalments_total: number;
};
type MfRow = { id: string; fund_name: string; invested: number; current_value: number; monthly_sip: number };

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 24 * 60 * 60 * 1000);

export function openPortfolioStore(databasePath: string): PortfolioStore {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);

  const fds = db.prepare<[string], FdRow>(`
    SELECT id, account_last4, principal, rate_pct, maturity_date, instruction, interest_earned_fy
    FROM fixed_deposits WHERE user_id = ? ORDER BY maturity_date, id
  `);
  const rds = db.prepare<[string], RdRow>(`
    SELECT id, account_last4, monthly_instalment, rate_pct, instalments_paid, instalments_total
    FROM recurring_deposits WHERE user_id = ? ORDER BY created_at, id
  `);
  const mfs = db.prepare<[string], MfRow>(`
    SELECT id, fund_name, invested, current_value, monthly_sip
    FROM mutual_fund_holdings WHERE user_id = ? ORDER BY current_value DESC, id
  `);
  const holdingCount = db.prepare<[string, string, string], { n: number }>(`
    SELECT (SELECT count(*) FROM fixed_deposits WHERE user_id = ?)
         + (SELECT count(*) FROM recurring_deposits WHERE user_id = ?)
         + (SELECT count(*) FROM mutual_fund_holdings WHERE user_id = ?) AS n
  `);
  const insertFd = db.prepare<[string, string, string, number, number, string, MaturityInstruction, number]>(`
    INSERT INTO fixed_deposits
      (id, user_id, account_last4, principal, rate_pct, maturity_date, instruction, interest_earned_fy)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertRd = db.prepare<[string, string, string, number, number, number, number]>(`
    INSERT INTO recurring_deposits
      (id, user_id, account_last4, monthly_instalment, rate_pct, instalments_paid, instalments_total)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMf = db.prepare<[string, string, string, number, number, number]>(`
    INSERT INTO mutual_fund_holdings (id, user_id, fund_name, invested, current_value, monthly_sip)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const seed = db.transaction((userId: string, today: Date) => {
    const id = () => crypto.randomUUID();
    // SAMPLE figures for the demo customer; not real data.
    insertFd.run(id(), userId, "2231", 75_000, 6.9, isoDate(addDays(today, 12)), "not_given", 3_105);
    insertFd.run(id(), userId, "1024", 125_000, 7.1, isoDate(addDays(today, 210)), "auto_renew", 5_180);
    insertRd.run(id(), userId, "7781", 3_000, 6.75, 12, 60);
    insertMf.run(id(), userId, "[Sample Flexi Cap Fund]", 40_000, 47_500, 1_000);
    insertMf.run(id(), userId, "[Sample Large Cap Index Fund]", 30_000, 34_500, 1_000);
    insertMf.run(id(), userId, "[Sample Short Duration Debt Fund]", 15_000, 18_000, 0);
  });

  return {
    forUser(userId) {
      return {
        fixedDeposits: fds.all(userId).map((r) => ({
          id: r.id,
          maskedNumber: `FD ••••${r.account_last4}`,
          principal: r.principal,
          ratePct: r.rate_pct,
          maturityDate: r.maturity_date,
          instruction: r.instruction,
          interestEarnedFy: r.interest_earned_fy,
        })),
        recurringDeposits: rds.all(userId).map((r) => ({
          id: r.id,
          maskedNumber: `RD ••••${r.account_last4}`,
          monthlyInstalment: r.monthly_instalment,
          ratePct: r.rate_pct,
          instalmentsPaid: r.instalments_paid,
          instalmentsTotal: r.instalments_total,
        })),
        mutualFunds: mfs.all(userId).map((r) => ({
          id: r.id,
          fundName: r.fund_name,
          invested: r.invested,
          currentValue: r.current_value,
          monthlySip: r.monthly_sip,
        })),
      };
    },
    seedDemoPortfolioIfEmpty(userId, today = new Date()) {
      if ((holdingCount.get(userId, userId, userId)?.n ?? 0) > 0) return false;
      seed(userId, today);
      return true;
    },
    close() {
      db.close();
    },
  };
}
