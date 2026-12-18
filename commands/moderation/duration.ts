import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors, MAX_TIMEOUT_MS } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { buildDmEmbed } from '../../lib/moderation/embeds';
import { findInfraction, updateTimeoutLength } from '../../lib/moderation/infractions';
import { sendDm, sendToModLog } from '../../lib/moderation/modlog';
import { assertCanModerate, getExecutor } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, truncate } from '../../lib/utils/common';
import { formatDuration, parseDuration } from '../../lib/utils/duration';
import { withLock } from '../../lib/utils/locks';
import { successEmbed } from '../../lib/utils/embeds';
import { MAX_REASON_LENGTH } from '../../lib/constants';

export class DurationCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'duration',
      description:
        'Changes how long a muted member stays muted. A plain time (6h) sets the mute to that long from now. +6h adds time to the mute and -6h takes time off.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['muteduration', 'mutetime'],
      usage: 'duration [mute ID: String] [time: Time | +time | -time] [...reason: String]',
      examples: ['duration 1537241823267791008 6h', 'duration 1537241823267791008 +6h', 'duration 1537241823267791008 -30m appealed']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const { guild } = message;

    const idArg = await args.pickResult('string');
    if (idArg.isErr()) throw userError('You must provide the infraction ID of the mute.');

    const infraction = await findInfraction(guild.id, idArg.unwrap());
    if (!infraction) throw userError('I could not find an infraction with that ID.');
    if (infraction.type !== 'TIMEOUT') throw userError('That infraction is not a mute.');

    const member = await guild.members.fetch(infraction.userId).catch(() => null);
    if (!member) throw userError('That user is no longer in this server.');
    assertCanModerate(executor, member, 'change the mute of', 'moderatable');

    const durationArg = await args.pickResult('string');
    if (durationArg.isErr()) throw userError('You must provide the new duration.');

    // "6h" sets the mute, "+6h" adds to it and "-6h" takes time off it.
    const raw = durationArg.unwrap().trim();
    const mode = raw.startsWith('+') ? 'add' : raw.startsWith('-') ? 'subtract' : 'set';
    const amountMs = parseDuration(mode === 'set' ? raw : raw.slice(1));
    if (amountMs === null || amountMs < 1000) {
      throw userError('You must provide a valid duration (eg. `10s`, `30m`, `6h`, `2d`, or `+6h` to add time).');
    }

    const reason = (await args.restResult('string')).unwrapOr('').trim();
    if (reason.length > MAX_REASON_LENGTH) {
      throw userError(`Your reason is too long (${reason.length}/${MAX_REASON_LENGTH} characters).`);
    }

    if (!member.isCommunicationDisabled()) throw userError('This user is not muted.');

    const previousEnd = member.communicationDisabledUntil;
    const remainingMs = Math.max(0, previousEnd.getTime() - Date.now());
    const newMs = mode === 'set' ? amountMs : mode === 'add' ? remainingMs + amountMs : remainingMs - amountMs;

    if (newMs < 1000) throw userError('That would end the mute already. Use the unmute command instead.');
    if (newMs > MAX_TIMEOUT_MS) throw userError('A mute can last at most 28 days.');

    await withLock(`duration:${member.id}`, 'duration change', async () => {
      const newEnd = new Date(Date.now() + newMs);

      await member.timeout(newMs, truncate(`Mute duration changed by ${message.author.username}${reason ? `: ${reason}` : ''}`, 512));

      // Keep the stored infraction in step with the real mute.
      const totalMs = Date.now() - infraction.issuedAt.getTime() + newMs;
      await updateTimeoutLength(infraction.id, totalMs, newEnd);

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [successEmbed(`<@${member.id}> will now be muted for **${formatDuration(newMs)}** from now${mode === 'add' ? ` (added ${formatDuration(amountMs)})` : mode === 'subtract' ? ` (removed ${formatDuration(amountMs)})` : ''}.`)]
      });

      await sendToModLog(
        guild,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle(`Mute duration changed| Case ${infraction.id}`)
          .addFields(
            { name: 'User', value: `<@${member.id}> (${member.user.username}, \`${member.id}\`)`, inline: true },
            { name: 'Changed by', value: `<@${message.author.id}>`, inline: true },
            {
              name: 'Was due to end',
              value: previousEnd ? `<t:${Math.floor(previousEnd.getTime() / 1000)}:R>` : 'unknown',
              inline: true
            },
            { name: 'Now ends', value: `<t:${Math.floor(newEnd.getTime() / 1000)}:R> (${formatDuration(newMs)} from now)`, inline: true },
            ...(reason ? [{ name: 'Reason', value: truncate(reason, 1000) }] : [])
          )
          .setTimestamp()
      );

      await sendDm(
        member.user,
        buildDmEmbed({
          guild,
          title: `Your mute was changed in ${guild.name}`,
          color: Colors.warn,
          reason: reason || 'No reason provided.',
          infractionId: infraction.id,
          fields: [{ name: 'Expires', value: formatDuration(newMs) }]
        })
      );
    });
  }
}
