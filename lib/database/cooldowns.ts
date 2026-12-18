import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { env } from '../env';

/**
 * Command cooldowns stored in a small SQLite file, so they survive restarts.
 * better-sqlite3 is synchronous, so check-and-set is atomic inside this process.
 */
export class CooldownStore {
  private readonly db: Database.Database;
  private readonly select: Database.Statement<[string, string]>;
  private readonly upsert: Database.Statement<[string, string, number]>;
  private readonly purge: Database.Statement<[number]>;

  public constructor(path: string) {
    const file = resolve(path);
    mkdirSync(dirname(file), { recursive: true });

    this.db = new Database(file);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cooldowns (
        command    TEXT    NOT NULL,
        user_id    TEXT    NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY (command, user_id)
      ) WITHOUT ROWID;
    `);

    this.select = this.db.prepare('SELECT expires_at FROM cooldowns WHERE command = ? AND user_id = ?');
    this.upsert = this.db.prepare(
      `INSERT INTO cooldowns (command, user_id, expires_at) VALUES (?, ?, ?)
       ON CONFLICT (command, user_id) DO UPDATE SET expires_at = excluded.expires_at`
    );
    this.purge = this.db.prepare('DELETE FROM cooldowns WHERE expires_at <= ?');
  }

  /**
   * Starts a cooldown if the user is not on one.
   * @returns 0 when the command may run, otherwise the milliseconds remaining.
   */
  public consume(command: string, userId: string, seconds: number): number {
    const now = Date.now();
    const row = this.select.get(command, userId) as { expires_at: number } | undefined;
    if (row && row.expires_at > now) return row.expires_at - now;

    this.upsert.run(command, userId, now + seconds * 1000);
    return 0;
  }

  public purgeExpired(): number {
    return this.purge.run(Date.now()).changes;
  }

  public close(): void {
    this.db.close();
  }
}

export const cooldowns = new CooldownStore(env.sqlitePath);
