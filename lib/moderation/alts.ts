import { prisma } from '../database/prisma';

/** Links are stored once per pair, smallest ID first. */
const ordered = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/** @returns false when the two accounts were already linked. */
export async function linkAlts(guildId: string, a: string, b: string, createdBy: string): Promise<boolean> {
  const [userId, altId] = ordered(a, b);
  const existing = await prisma.altLink.findUnique({ where: { guildId_userId_altId: { guildId, userId, altId } } });
  if (existing) return false;
  await prisma.altLink.create({ data: { guildId, userId, altId, createdBy } });
  return true;
}

/** Every account connected to `userId` through any chain of links (not including `userId`). */
export async function findAlts(guildId: string, userId: string): Promise<string[]> {
  const seen = new Set<string>([userId]);
  let frontier = [userId];

  while (frontier.length > 0) {
    const rows = await prisma.altLink.findMany({
      where: { guildId, OR: [{ userId: { in: frontier } }, { altId: { in: frontier } }] }
    });
    const next: string[] = [];
    for (const row of rows) {
      for (const id of [row.userId, row.altId]) {
        if (!seen.has(id)) {
          seen.add(id);
          next.push(id);
        }
      }
    }
    frontier = next;
  }

  seen.delete(userId);
  return [...seen];
}

/** Removes every link that involves the user. Returns how many links were removed. */
export async function clearAlts(guildId: string, userId: string): Promise<number> {
  const result = await prisma.altLink.deleteMany({ where: { guildId, OR: [{ userId }, { altId: userId }] } });
  return result.count;
}
