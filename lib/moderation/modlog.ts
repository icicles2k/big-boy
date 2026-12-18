import type { Infraction } from '@prisma/client';
import type { EmbedBuilder, Guild, User } from 'discord.js';
import { env } from '../env';
import { logger } from '../logging/logger';
import { buildLogEmbed } from './embeds';

/** Posts an embed to the mod-log channel. Never throws. */
export async function sendToModLog(guild: Guild, embed: EmbedBuilder): Promise<void> {
  try {
    const channel = await guild.channels.fetch(env.modLogChannelId);
    if (channel?.isSendable()) {
      await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    } else {
      logger.warn(`The mod-log channel ${env.modLogChannelId} was not found in guild ${guild.id} or is not a text channel.`);
    }
  } catch (error) {
    logger.warn(`Could not post to the mod-log channel in guild ${guild.id}:`, error);
  }
}

export function logInfraction(guild: Guild, infraction: Infraction): Promise<void> {
  return sendToModLog(guild, buildLogEmbed(infraction));
}

/** Sends a direct message. Returns false when the user has DMs closed. */
export async function sendDm(user: User, embed: EmbedBuilder): Promise<boolean> {
  try {
    await user.send({ embeds: [embed] });
    return true;
  } catch (error) {
    logger.debug(`Could not DM ${user.username} (${user.id}):`, error);
    return false;
  }
}
