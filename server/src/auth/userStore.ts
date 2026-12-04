import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import type { AuthUser, Role } from "@app/shared";

/** bcrypt work factor: ~250 ms per hash on a laptop, slow enough to make guessing expensive. */
export const BCRYPT_COST = 12;

type UserRow = {
  id: string;
  username: string;
  email: string;
  name: string;
  role: Role;
  password_hash: string;
};

export type StoredUser = { user: AuthUser; passwordHash: string };

export type DemoAccount = {
  username: string;
  email: string;
  name: string;
  role: Role;
  password: string;
};

export type UserStore = {
  /** Finds a user by username or email (case-insensitive). */
  findByIdentifier(identifier: string): StoredUser | undefined;
  findById(id: string): AuthUser | undefined;
  /** Creates the account, or resets its password and profile if it already exists. */
  upsertDemoAccount(account: DemoAccount): void;
  close(): void;
};

const USERS_COLUMNS = `
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('customer', 'banker')),
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
`;

/** Databases created before the customer/banker split used roles user/admin: map them across once. */
function migrateLegacyRoles(db: Database.Database) {
  const table = db
    .prepare<[], { sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();
  if (!table || !table.sql.includes("'admin'")) return;
  db.transaction(() => {
    db.exec("ALTER TABLE users RENAME TO users_legacy");
    db.exec(`CREATE TABLE users (${USERS_COLUMNS})`);
    db.exec(`
      INSERT INTO users (id, username, email, name, role, password_hash, created_at)
      SELECT id, username, email, name,
             CASE role WHEN 'admin' THEN 'banker' ELSE 'customer' END,
             password_hash, created_at
      FROM users_legacy
    `);
    db.exec("DROP TABLE users_legacy");
  })();
}

function toAuthUser(row: UserRow): AuthUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export function openUserStore(databasePath: string): UserStore {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  migrateLegacyRoles(db);
  db.exec(`CREATE TABLE IF NOT EXISTS users (${USERS_COLUMNS})`);

  const byIdentifier = db.prepare<[string, string], UserRow>(
    "SELECT id, username, email, name, role, password_hash FROM users WHERE username = ? OR email = ?",
  );
  const byId = db.prepare<[string], UserRow>(
    "SELECT id, username, email, name, role, password_hash FROM users WHERE id = ?",
  );
  const upsert = db.prepare<[string, string, string, string, Role, string]>(`
    INSERT INTO users (id, username, email, name, role, password_hash) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (username) DO UPDATE SET
      email = excluded.email, name = excluded.name, role = excluded.role,
      password_hash = excluded.password_hash
  `);

  return {
    findByIdentifier(identifier) {
      const row = byIdentifier.get(identifier, identifier);
      return row ? { user: toAuthUser(row), passwordHash: row.password_hash } : undefined;
    },
    findById(id) {
      const row = byId.get(id);
      return row ? toAuthUser(row) : undefined;
    },
    upsertDemoAccount({ username, email, name, role, password }) {
      const hash = bcrypt.hashSync(password, BCRYPT_COST);
      upsert.run(crypto.randomUUID(), username, email, name, role, hash);
    },
    close() {
      db.close();
    },
  };
}
