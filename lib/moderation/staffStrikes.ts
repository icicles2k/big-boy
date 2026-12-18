import type { StaffStrike } from '@prisma/client';
import { prisma } from '../database/prisma';
import { randomCode } from '../utils/common';

/** Strikes needed before a staff member loses their staff roles. */
export const STRIKE_LIMIT = 3;

export interface AddStrikeInput {
  guildId: string;
  userId: string;
  username: string;
  issuerId: string;
  issuerName: string;
  reason: string;
}

export async function addStrike(input: AddStrikeInput): Promise<StaffStrike> {
  // IDs are short random codes, so retry on the (very unlikely) collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.staffStrike.create({ data: { id: randomCode(8), ...input } });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'P2002' || attempt === 4) throw error;
    }
  }
  throw new Error('Could not generate a unique strike ID.');
}

/** Strikes that have not been used up by a staff role removal yet. */
export function countStrikes(guildId: string, userId: string): Promise<number> {
  return prisma.staffStrike.count({ where: { guildId, userId, cleared: false } });
}

export async function clearStrikes(guildId: string, userId: string): Promise<void> {
  await prisma.staffStrike.updateMany({ where: { guildId, userId, cleared: false }, data: { cleared: true } });
}
