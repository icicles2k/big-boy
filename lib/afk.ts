import type { AfkStatus } from '@prisma/client';
import { prisma } from './database/prisma';

export const MAX_AFK_REASON = 100;

/** AFK statuses are cached in memory so ordinary messages do not hit the database. */
const cache = new Map<string, AfkStatus>();
const key = (guildId: string, userId: string) => `${guildId}:${userId}`;

export async function loadAfk(): Promise<void> {
  cache.clear();
  for (const status of await prisma.afkStatus.findMany()) cache.set(key(status.guildId, status.userId), status);
}

export function getAfk(guildId: string, userId: string): AfkStatus | undefined {
  return cache.get(key(guildId, userId));
}

export async function setAfk(guildId: string, userId: string, reason: string): Promise<AfkStatus> {
  const status = await prisma.afkStatus.upsert({
    where: { guildId_userId: { guildId, userId } },
    create: { guildId, userId, reason },
    update: { reason, since: new Date() }
  });
  cache.set(key(guildId, userId), status);
  return status;
}

export async function clearAfk(guildId: string, userId: string): Promise<void> {
  cache.delete(key(guildId, userId));
  await prisma.afkStatus.deleteMany({ where: { guildId, userId } });
}

/** Clears every AFK status in a server. Returns how many were cleared. */
export async function clearAllAfk(guildId: string): Promise<number> {
  for (const [id, status] of cache) if (status.guildId === guildId) cache.delete(id);
  return (await prisma.afkStatus.deleteMany({ where: { guildId } })).count;
}
