import { ChannelType, PermissionFlagsBits, type Guild, type GuildBasedChannel, type TextChannel, type NewsChannel } from 'discord.js';
import { prisma } from '../database/prisma';

export type LockableChannel = TextChannel | NewsChannel;

export function isLockable(channel: GuildBasedChannel | null | undefined): channel is LockableChannel {
  return !!channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement);
}

export type LockResult = 'locked' | 'already' | 'unavailable' | 'failed';
export type UnlockResult = 'unlocked' | 'not-locked' | 'failed';

/** Stops @everyone from sending messages in a channel and remembers how it was before. */
export async function lockChannel(guild: Guild, channel: LockableChannel, lockedBy: string, reason: string): Promise<LockResult> {
  if (await prisma.channelLock.findUnique({ where: { channelId: channel.id } })) return 'already';

  const everyone = guild.roles.everyone;
  // Channels @everyone cannot talk in anyway (rules, announcements...) are left alone.
  if (!channel.permissionsFor(everyone).has(PermissionFlagsBits.SendMessages)) return 'already';
  if (!channel.manageable) return 'unavailable';

  const overwrite = channel.permissionOverwrites.cache.get(everyone.id);
  const previous = overwrite?.allow.has(PermissionFlagsBits.SendMessages) ? 'allow' : 'neutral';

  try {
    await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });
  } catch {
    return 'failed';
  }
  await prisma.channelLock.create({ data: { channelId: channel.id, guildId: guild.id, previous, lockedBy } });
  return 'locked';
}

/** Gives @everyone back what the lock took away. Only works on channels the bot locked. */
export async function unlockChannel(guild: Guild, channel: LockableChannel, reason: string): Promise<UnlockResult> {
  const lock = await prisma.channelLock.findUnique({ where: { channelId: channel.id } });
  if (!lock) return 'not-locked';

  try {
    await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: lock.previous === 'allow' ? true : null }, { reason });
  } catch {
    return 'failed';
  }
  await prisma.channelLock.delete({ where: { channelId: channel.id } }).catch(() => undefined);
  return 'unlocked';
}

/** Channels that have lock records (used by unlock --server, also covers deleted channels). */
export async function lockedChannelIds(guildId: string): Promise<string[]> {
  const rows = await prisma.channelLock.findMany({ where: { guildId }, select: { channelId: true } });
  return rows.map((row) => row.channelId);
}

export async function forgetLock(channelId: string): Promise<void> {
  await prisma.channelLock.deleteMany({ where: { channelId } });
}
