import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { openUserStore } from "../src/auth/userStore";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("openUserStore", () => {
  it("migrates a database created with the old user/admin roles to customer/banker", () => {
    const dir = mkdtempSync(join(tmpdir(), "userstore-"));
    dirs.push(dir);
    const path = join(dir, "app.db");

    const legacy = new Database(path);
    legacy.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('user', 'admin')), password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users (id, username, email, name, role, password_hash) VALUES
        ('1', 'demo', 'demo@example.com', 'Demo', 'user', 'h1'),
        ('2', 'admin', 'admin@example.com', 'Admin', 'admin', 'h2');
    `);
    legacy.close();

    const store = openUserStore(path);
    expect(store.findById("1")?.role).toBe("customer");
    expect(store.findById("2")?.role).toBe("banker");
    expect(store.findByIdentifier("ADMIN")?.passwordHash).toBe("h2");
    store.close();

    // Re-opening an already migrated database is a no-op.
    const again = openUserStore(path);
    expect(again.findById("2")?.role).toBe("banker");
    again.close();
  });
});
