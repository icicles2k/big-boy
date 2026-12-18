import { Prisma, type Infraction, type InfractionSource, type InfractionType } from '@prisma/client';
import { prisma } from '../database/prisma';
import { DAY, randomCode } from '../utils/common';

export interface CreateInfractionInput {
  guildId: string;
  type: InfractionType;
  source?: InfractionSource;
  userId: string;
  username: string;
  moderatorId: string;
  moderatorName: string;
  reason: string;
  content?: string;
  durationMs?: number;
  endsAt?: Date;
  expiresAt?: Date | null;
}

/** Creates an infraction with a short, unique, human-friendly ID. */
export async function createInfraction(input: CreateInfractionInput): Promise<Infraction> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.infraction.create({
        data: {
          id: randomCode(8),
          guildId: input.guildId,
          type: input.type,
          source: input.source ?? 'MANUAL',
          userId: input.userId,
          username: input.username,
          moderatorId: input.moderatorId,
          moderatorName: input.moderatorName,
          reason: input.reason,
          content: input.content,
          durationMs: input.durationMs === undefined ? undefined : BigInt(input.durationMs),
          endsAt: input.endsAt,
          expiresAt: input.expiresAt ?? null
        }
      });
    } catch (error) {
      // P2002 = the random ID already exists; try another one.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue;
      throw error;
    }
  }
  throw new Error('Could not generate a unique infraction ID.');
}

/** Matches infractions that have not expired yet. */
function notExpired(): Prisma.InfractionWhereInput {
  return { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
}

export function isExpired(infraction: Infraction): boolean {
  return infraction.expiresAt !== null && infraction.expiresAt.getTime() <= Date.now();
}

export function listInfractions(guildId: string, userId: string, includeExpired: boolean): Promise<Infraction[]> {
  return prisma.infraction.findMany({
    where: { guildId, userId, ...(includeExpired ? {} : notExpired()) },
    orderBy: { issuedAt: 'asc' }
  });
}

export function findInfraction(guildId: string, id: string): Promise<Infraction | null> {
  return prisma.infraction.findFirst({ where: { guildId, id: id.trim().toUpperCase() } });
}

export function updateReason(id: string, reason: string): Promise<Infraction> {
  return prisma.infraction.update({ where: { id }, data: { reason } });
}

export async function deleteInfraction(id: string): Promise<void> {
  await prisma.infraction.deleteMany({ where: { id } });
}

export async function deleteAllForUser(guildId: string, userId: string): Promise<number> {
  const result = await prisma.infraction.deleteMany({ where: { guildId, userId } });
  return result.count;
}

/** Warns that have not expired yet (manual and automod). */
export function countActiveWarns(guildId: string, userId: string): Promise<number> {
  return prisma.infraction.count({ where: { guildId, userId, type: 'WARN', ...notExpired() } });
}

/** Warns issued in the last `windowMs` milliseconds. */
export function countRecentWarns(guildId: string, userId: string, windowMs: number): Promise<number> {
  return prisma.infraction.count({
    where: { guildId, userId, type: 'WARN', issuedAt: { gte: new Date(Date.now() - windowMs) } }
  });
}

/** Mutes issued by automod in the last `windowMs` milliseconds. */
export function countAutomodTimeouts(guildId: string, userId: string, windowMs: number): Promise<number> {
  return prisma.infraction.count({
    where: { guildId, userId, type: 'TIMEOUT', source: 'AUTOMOD', issuedAt: { gte: new Date(Date.now() - windowMs) } }
  });
}

/** Stops the "you've been unmuted" DM for mutes that were ended by hand. */
export async function markTimeoutsEnded(guildId: string, userId: string): Promise<void> {
  await prisma.infraction.updateMany({
    where: { guildId, userId, type: 'TIMEOUT', endNotified: false },
    data: { endNotified: true }
  });
}

/** Deletes infractions that expired more than `retentionDays` days ago. */
export async function purgeOldInfractions(retentionDays: number): Promise<number> {
  if (retentionDays <= 0) return 0;
  const cutoff = new Date(Date.now() - retentionDays * DAY);
  const result = await prisma.infraction.deleteMany({ where: { expiresAt: { lt: cutoff } } });
  return result.count;
}

/** The most recent mute recorded for a user. */
export function findLatestTimeout(guildId: string, userId: string): Promise<Infraction | null> {
  return prisma.infraction.findFirst({
    where: { guildId, userId, type: 'TIMEOUT' },
    orderBy: { issuedAt: 'desc' }
  });
}

/** Stores a changed mute length and makes sure the "mute ended" DM is sent at the new end time. */
export function updateTimeoutLength(id: string, totalDurationMs: number, endsAt: Date): Promise<Infraction> {
  return prisma.infraction.update({
    where: { id },
    data: { durationMs: BigInt(totalDurationMs), endsAt, endNotified: false }
  });
}
