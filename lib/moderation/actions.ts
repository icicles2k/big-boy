import type { Infraction, InfractionSource } from '@prisma/client';
import type { APIEmbedField, Guild, GuildMember, User } from 'discord.js';
import { Colors } from '../constants';
import { env } from '../env';
import { DAY, truncate } from '../utils/common';
import { formatDuration } from '../utils/duration';
import { buildDmEmbed } from './embeds';
import { createInfraction, deleteInfraction, markTimeoutsEnded } from './infractions';
import { logInfraction, sendDm } from './modlog';

/** Who is responsible for an action: a moderator, or the bot itself (automod). */
export interface Actor {
  id: string;
  name: string;
}

export const actorFromUser = (user: User): Actor => ({ id: user.id, name: user.username });

interface BaseOptions {
  guild: Guild;
  actor: Actor;
  reason: string;
  source?: InfractionSource;
  /** The offending message (automod only). */
  content?: string;
}

/** Infraction records for mutes are kept for 30 days. */
const MUTE_RECORD_DAYS = 30;

const auditReason = (actor: Actor, reason: string) => truncate(`${reason} (by ${actor.name})`, 512);

function baseData(options: BaseOptions, user: User) {
  return {
    guildId: options.guild.id,
    source: options.source,
    userId: user.id,
    username: user.username,
    moderatorId: options.actor.id,
    moderatorName: options.actor.name,
    reason: options.reason,
    content: options.content
  };
}

export async function warnMember(
  options: BaseOptions & {
    member: GuildMember;
    expiresInDays: number;
    /** Extra text for the DM. Leave out for the default (APPEAL_INFO), or pass null for none. */
    additionalInfo?: string | null;
  }
): Promise<Infraction> {
  const { guild, member, reason, expiresInDays } = options;

  const infraction = await createInfraction({
    ...baseData(options, member.user),
    type: 'WARN',
    expiresAt: new Date(Date.now() + expiresInDays * DAY)
  });

  const fields: APIEmbedField[] = [];
  const info = options.additionalInfo === undefined ? env.appealInfo : options.additionalInfo;
  if (info) fields.push({ name: 'Additional Information', value: truncate(info, 1000) });
  fields.push({ name: 'Expires', value: formatDuration(expiresInDays * DAY) });

  await sendDm(
    member.user,
    buildDmEmbed({ guild, title: `You've been warned in ${guild.name}`, color: Colors.warn, reason, infractionId: infraction.id, fields })
  );
  await logInfraction(guild, infraction);
  return infraction;
}

export async function noteMember(options: BaseOptions & { member: GuildMember }): Promise<Infraction> {
  const { guild, member, reason } = options;

  const infraction = await createInfraction({ ...baseData(options, member.user), type: 'NOTE' });

  await sendDm(
    member.user,
    buildDmEmbed({
      guild,
      title: `You've been noted in ${guild.name}`,
      color: Colors.error,
      reason,
      infractionId: infraction.id,
      description: env.appealInfo
    })
  );
  await logInfraction(guild, infraction);
  return infraction;
}

export async function timeoutMember(
  options: BaseOptions & { member: GuildMember; durationMs: number; dmFields?: APIEmbedField[] }
): Promise<Infraction> {
  const { guild, member, reason, durationMs } = options;

  const infraction = await createInfraction({
    ...baseData(options, member.user),
    type: 'TIMEOUT',
    durationMs,
    endsAt: new Date(Date.now() + durationMs),
    expiresAt: new Date(Date.now() + MUTE_RECORD_DAYS * DAY)
  });

  try {
    await member.timeout(durationMs, auditReason(options.actor, reason));
  } catch (error) {
    await deleteInfraction(infraction.id);
    throw error;
  }

  await sendDm(
    member.user,
    buildDmEmbed({
      guild,
      title: `You've been muted in ${guild.name}`,
      color: Colors.warn,
      reason,
      infractionId: infraction.id,
      fields: [...(options.dmFields ?? []), { name: 'Expires', value: formatDuration(durationMs) }]
    })
  );
  await logInfraction(guild, infraction);
  return infraction;
}

export async function untimeoutMember(options: BaseOptions & { member: GuildMember }): Promise<Infraction> {
  const { guild, member, reason } = options;

  await member.timeout(null, auditReason(options.actor, reason));
  await markTimeoutsEnded(guild.id, member.id);

  const infraction = await createInfraction({ ...baseData(options, member.user), type: 'UNTIMEOUT' });

  await sendDm(
    member.user,
    buildDmEmbed({ guild, title: `You've been unmuted in ${guild.name}`, color: Colors.success, reason, infractionId: infraction.id })
  );
  await logInfraction(guild, infraction);
  return infraction;
}

export async function banUser(
  options: BaseOptions & { user: User; inGuild: boolean; deleteMessageSeconds?: number }
): Promise<Infraction> {
  const { guild, user, reason } = options;

  const infraction = await createInfraction({ ...baseData(options, user), type: 'BAN' });

  // Banned users share no server with the bot any more, so DM first.
  if (options.inGuild) {
    await sendDm(
      user,
      buildDmEmbed({
        guild,
        title: `You've been banned from ${guild.name}`,
        color: Colors.error,
        reason,
        infractionId: infraction.id,
        description: env.appealUrl ? `You may appeal this ban by clicking [here](<${env.appealUrl}>).` : undefined
      })
    );
  }

  try {
    await guild.members.ban(user.id, {
      reason: auditReason(options.actor, reason),
      deleteMessageSeconds: options.deleteMessageSeconds ?? 0
    });
  } catch (error) {
    await deleteInfraction(infraction.id);
    throw error;
  }

  await logInfraction(guild, infraction);
  return infraction;
}

export async function unbanUser(options: BaseOptions & { user: User }): Promise<Infraction> {
  const { guild, user, reason } = options;

  await guild.members.unban(user.id, auditReason(options.actor, reason));

  const infraction = await createInfraction({ ...baseData(options, user), type: 'UNBAN' });
  await logInfraction(guild, infraction);
  return infraction;
}

export async function kickMember(options: BaseOptions & { member: GuildMember }): Promise<Infraction> {
  const { guild, member, reason } = options;

  const infraction = await createInfraction({ ...baseData(options, member.user), type: 'KICK' });

  // Kicked members share no server with the bot any more, so DM first.
  await sendDm(
    member.user,
    buildDmEmbed({
      guild,
      title: `You've been kicked from ${guild.name}`,
      color: Colors.error,
      reason,
      infractionId: infraction.id,
      description: 'You may rejoin the server, but further rule breaking can get you banned.'
    })
  );

  try {
    await member.kick(auditReason(options.actor, reason));
  } catch (error) {
    await deleteInfraction(infraction.id);
    throw error;
  }

  await logInfraction(guild, infraction);
  return infraction;
}
