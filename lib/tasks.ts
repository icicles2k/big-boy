import type { Client } from 'discord.js';
import { Colors } from './constants';
import { automod } from './automod/automod';
import { cooldowns } from './database/cooldowns';
import { prisma } from './database/prisma';
import { env } from './env';
import { reportError } from './errors/reporter';
import { logger } from './logging/logger';
import { buildDmEmbed } from './moderation/embeds';
import { purgeOldInfractions } from './moderation/infractions';
import { sendDm } from './moderation/modlog';
import { DAY, HOUR, MINUTE } from './utils/common';

/** Wraps a task so a failure is reported instead of crashing the interval. */
function safely(name: string, task: () => Promise<void>): () => Promise<void> {
  return async () => {
    try {
      await task();
    } catch (error) {
      await reportError(error, { source: `task:${name}` });
    }
  };
}

/**
 * DMs "you've been unmuted" when a mute runs out. Works from the database, so it
 * also catches mutes that ended while the bot was offline.
 */
async function notifyEndedTimeouts(client: Client<true>): Promise<void> {
  const due = await prisma.infraction.findMany({
    where: { type: 'TIMEOUT', endNotified: false, endsAt: { lte: new Date() } },
    orderBy: { endsAt: 'asc' },
    take: 50
  });

  for (const infraction of due) {
    const guild = client.guilds.cache.get(infraction.guildId);
    const member = guild ? await guild.members.fetch(infraction.userId).catch(() => null) : null;

    // A newer mute may have extended the timeout: wait until it really ended.
    if (member?.isCommunicationDisabled()) continue;

    const claimed = await prisma.infraction.updateMany({
      where: { id: infraction.id, endNotified: false },
      data: { endNotified: true }
    });
    if (claimed.count === 0 || !guild || !member) continue;

    await sendDm(
      member.user,
      buildDmEmbed({
        guild,
        title: `You've been unmuted in ${guild.name}`,
        color: Colors.success,
        reason: '[Auto] Mute Cleared',
        infractionId: infraction.id
      })
    );
  }
}

async function housekeeping(): Promise<void> {
  const purged = await purgeOldInfractions(env.retentionDays);
  if (purged > 0) logger.info(`Deleted ${purged} infraction(s) that expired more than ${env.retentionDays} days ago.`);

  await prisma.errorReport.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * DAY) } } });

  cooldowns.purgeExpired();
  automod.prune();
}

export function startTasks(client: Client<true>): void {
  const notify = safely('notify-ended-timeouts', () => notifyEndedTimeouts(client));
  const clean = safely('housekeeping', housekeeping);

  setInterval(notify, MINUTE);
  setInterval(clean, HOUR);

  void notify();
  void clean();
}
