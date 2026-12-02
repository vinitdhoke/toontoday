import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { config } from '../config.js';

let dbInstance: DatabaseSyncType | null = null;

function createMemoryDb(): DatabaseSyncType {
  const users = new Map<string, any>();
  const bookmarks = new Map<string, any>();
  const history = new Map<string, any>();

  const shim = {
    exec() {},
    prepare(sql: string) {
      const q = sql.replace(/\s+/g, ' ').trim();
      return {
        get(...args: any[]) {
          if (q.startsWith('SELECT id, is_guest, google_id, email, name, avatar_url FROM users WHERE id = ?')) {
            return users.get(args[0]);
          }
          if (q.startsWith('SELECT id FROM users WHERE google_id = ?')) {
            for (const u of users.values()) if (u.google_id === args[0]) return { id: u.id };
            return undefined;
          }
          return undefined;
        },
        all(...args: any[]) {
          if (q.includes('FROM bookmarks WHERE user_id = ?')) {
            return [...bookmarks.values()]
              .filter((b) => b.user_id === args[0])
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
          }
          if (q.includes('FROM reading_history WHERE user_id = ?')) {
            return [...history.values()]
              .filter((h) => h.user_id === args[0])
              .sort((a, b) => b.read_at.localeCompare(a.read_at))
              .slice(0, 50);
          }
          return [];
        },
        run(...args: any[]) {
          if (q.startsWith('INSERT INTO users (id, is_guest, name, created_at)')) {
            users.set(args[0], { id: args[0], is_guest: 1, google_id: null, email: null, name: args[1], avatar_url: null, created_at: args[2] });
          } else if (q.startsWith('INSERT INTO users (id, is_guest, google_id')) {
            users.set(args[0], { id: args[0], is_guest: 0, google_id: args[1], email: args[2], name: args[3], avatar_url: args[4], created_at: args[5] });
          } else if (q.startsWith('UPDATE users SET email = ?')) {
            const u = users.get(args[3]);
            if (u) Object.assign(u, { email: args[0], name: args[1], avatar_url: args[2] });
          } else if (q.startsWith('INSERT INTO bookmarks')) {
            bookmarks.set(`${args[1]}:${args[2]}`, { id: args[0], user_id: args[1], title_id: args[2], status: args[3], title: args[4], cover_url: args[5], format: args[6], updated_at: args[7] });
          } else if (q.startsWith('DELETE FROM bookmarks')) {
            bookmarks.delete(`${args[0]}:${args[1]}`);
          } else if (q.startsWith('INSERT INTO reading_history')) {
            history.set(`${args[1]}:${args[2]}`, { id: args[0], user_id: args[1], title_id: args[2], chapter_id: args[3], chapter_number: args[4], page_index: args[5], total_pages: args[6], title: args[7], cover_url: args[8], format: args[9], read_at: args[10] });
          }
          return { changes: 1 };
        },
      };
    },
  };
  return shim as unknown as DatabaseSyncType;
}

export function getDb(): DatabaseSyncType {
  if (dbInstance) return dbInstance;

  try {
    const require = createRequire(import.meta.url);
    const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
    if (config.dbPath !== ':memory:') {
      mkdirSync(dirname(config.dbPath), { recursive: true });
    }
    const db = new DatabaseSync(config.dbPath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        is_guest INTEGER NOT NULL DEFAULT 1,
        google_id TEXT UNIQUE,
        email TEXT,
        name TEXT NOT NULL,
        avatar_url TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bookmarks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title_id TEXT NOT NULL,
        status TEXT NOT NULL,
        title TEXT NOT NULL,
        cover_url TEXT NOT NULL,
        format TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, title_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS reading_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title_id TEXT NOT NULL,
        chapter_id TEXT NOT NULL,
        chapter_number TEXT,
        page_index INTEGER NOT NULL DEFAULT 0,
        total_pages INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL,
        cover_url TEXT NOT NULL,
        format TEXT NOT NULL,
        read_at TEXT NOT NULL,
        UNIQUE(user_id, title_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
    dbInstance = db;
    return db;
  } catch {
    dbInstance = createMemoryDb();
    return dbInstance;
  }
}
