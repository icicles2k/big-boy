import type { Infraction, InfractionType } from '@prisma/client';
import { EmbedBuilder, type APIEmbedField, type Guild } from 'discord.js';
import { Colors } from '../constants';
import { truncate } from '../utils/common';
import { formatDuration } from '../utils/duration';

export const TYPE_LABEL: Record<InfractionType, string> = {
  WARN: 'Warn',
  NOTE: 'Note',
  TIMEOUT: 'Mute',
  UNTIMEOUT: 'Unmute',
  BAN: 'Ban',
  UNBAN: 'Unban',
  KICK: 'Kick'
};

const TYPE_COLOR: Record<InfractionType, number> = {
  WARN: Colors.warn,
  NOTE: Colors.success,
  TIMEOUT: Colors.warn,
  UNTIMEOUT: Colors.success,
  BAN: Colors.error,
  UNBAN: Colors.success,
  KICK: Colors.error
};

const unixSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** Embed posted in the mod-log channel for every infraction. */
export function buildLogEmbed(infraction: Infraction): EmbedBuilder {
  const fields: APIEmbedField[] = [
    { name: 'User', value: `<@${infraction.userId}> (${infraction.username}, \`${infraction.userId}\`)`, inline: true },
    {
      name: 'Moderator',
      value: `${infraction.source === 'AUTOMOD' ? '[Automod] ' : ''}<@${infraction.moderatorId}> (${infraction.moderatorName})`,
      inline: true
    },
    { name: 'Reason', value: truncate(infraction.reason, 1000) }
  ];

  if (infraction.durationMs !== null) {
    fields.push({ name: 'Duration', value: formatDuration(Number(infraction.durationMs)), inline: true });
  }
  if (infraction.expiresAt) {
    fields.push({ name: 'Record expires', value: `<t:${unixSeconds(infraction.expiresAt)}:R>`, inline: true });
  }
  if (infraction.content) {
    fields.push({ name: 'Message', value: truncate(infraction.content, 1000) });
  }

  return new EmbedBuilder()
    .setColor(TYPE_COLOR[infraction.type])
    .setTitle(`${TYPE_LABEL[infraction.type]} | Case ${infraction.id}`)
    .addFields(fields)
    .setTimestamp(infraction.issuedAt);
}

export interface DmOptions {
  guild: Guild;
  title: string;
  color: number;
  reason: string;
  infractionId?: string;
  description?: string;
  fields?: APIEmbedField[];
}

/** Embed sent to a member's DMs when something happens to them. */
export function buildDmEmbed(options: DmOptions): EmbedBuilder {
  const client = options.guild.client;
  const embed = new EmbedBuilder()
    .setColor(options.color)
    .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
    .setTitle(options.title)
    .addFields({ name: 'Reason', value: truncate(options.reason, 1000) }, ...(options.fields ?? []))
    .setTimestamp();

  if (options.description) embed.setDescription(options.description);
  if (options.infractionId) embed.setFooter({ text: `Infraction ID: ${options.infractionId}` });
  return embed;
}
