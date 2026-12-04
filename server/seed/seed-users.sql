-- Seed login accounts for the SQLite users table (server/src/auth/userStore.ts).
-- Passwords are bcrypt hashes (cost 12); the plaintext is NOT stored here.
-- Apply:  sqlite3 server/data/app.db < server/seed/seed-users.sql
-- Re-running is safe: existing usernames get their email, name, role and password reset.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('customer', 'banker')),
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

BEGIN;
INSERT INTO users (id, username, email, name, role, password_hash)
VALUES ('86c4c0c7-b1f3-4a8d-a424-7e1ce9aec60e', 'customer', 'customer@example.com', '[Sample Customer]', 'customer', '$2b$12$eJuvsSP42ZT3zGg7YDuZ2ux6QHTr/ydPk.zx9grG3xNsz7Kavfb8O')
ON CONFLICT (username) DO UPDATE SET
  email = excluded.email, name = excluded.name, role = excluded.role,
  password_hash = excluded.password_hash;

INSERT INTO users (id, username, email, name, role, password_hash)
VALUES ('6f360094-04a1-433c-b47f-ec5e29d6f892', 'banker', 'banker@example.com', '[Sample Banker]', 'banker', '$2b$12$/yZ.xdes6SQxH4GaAXbPleubTS1HN/BrFTGjyiIYW3xYy9hG2Po3.')
ON CONFLICT (username) DO UPDATE SET
  email = excluded.email, name = excluded.name, role = excluded.role,
  password_hash = excluded.password_hash;

COMMIT;
