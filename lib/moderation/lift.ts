import type { Infraction } from '@prisma/client';
import type { Guild } from 'discord.js';
import { prisma } from '../database/prisma';
import { logger } from '../logging/logger';

export type LiftResult = 'unmuted' | 'unbanned' | 'none' | 'failed';

/**
 * Ends the real punishment behind an infraction that is about to be deleted.
 * - A mute is lifted only if it is the user's latest mute and it is still running.
 * - A ban is lifted only if the user is still banned and there is no later unban.
 * Warns and notes have no punishment attached, so nothing happens.
 */
export async function liftPunishment(guild: Guild, infraction: Infraction, reason: string): Promise<LiftResult> {
  try {
    if (infraction.type === 'TIMEOUT') {
      const latest = await prisma.infraction.findFirst({
        where: { guildId: guild.id, userId: infraction.userId, type: 'TIMEOUT' },
        orderBy: { issuedAt: 'desc' }
      });
      if (latest?.id !== infraction.id) return 'none';

      const member = await guild.members.fetch(infraction.userId).catch(() => null);
      if (!member?.isCommunicationDisabled()) return 'none';

      await member.timeout(null, reason);
      return 'unmuted';
    }

    if (infraction.type === 'BAN') {
      const later = await prisma.infraction.findFirst({
        where: { guildId: guild.id, userId: infraction.userId, type: 'UNBAN', issuedAt: { gt: infraction.issuedAt } }
      });
      if (later) return 'none';

      const ban = await guild.bans.fetch(infraction.userId).catch(() => null);
      if (!ban) return 'none';

      await guild.bans.remove(infraction.userId, reason);
      return 'unbanned';
    }
  } catch (error) {
    logger.warn(`Could not lift the punishment for infraction ${infraction.id}:`, error);
    return 'failed';
  }
  return 'none';
}

/** Text added to the confirmation message. */
export function liftNote(result: LiftResult): string {
  if (result === 'unmuted') return ' The mute was lifted too.';
  if (result === 'unbanned') return ' The ban was lifted too.';
  if (result === 'failed') return ' I could not lift the punishment itself. Check my permissions and do it by hand.';
  return '';
}
