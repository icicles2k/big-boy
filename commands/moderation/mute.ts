import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors, MAX_TIMEOUT_MS } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { actorFromUser, timeoutMember } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { parseDuration } from '../../lib/utils/duration';
import { withLock } from '../../lib/utils/locks';

export class MuteCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'mute',
      description: 'Mutes (times out) a member for a specified duration.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['m', 'shut', 'timeout'],
      usage: 'mute [user: User] [duration: Time] <...reason: String>',
      examples: ['mute 792168652563808306 8h spamming', 'mute 792168652563808306 1d12h repeated insults']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'mute');
    assertCanModerate(executor, member, 'mute', 'moderatable');

    const durationArg = await args.pickResult('string');
    if (durationArg.isErr()) throw userError('You must provide a duration.');

    const durationMs = parseDuration(durationArg.unwrap());
    if (durationMs === null || durationMs < 1000) {
      throw userError('You must provide a valid duration (eg. `10s`, `30m`, `6h`, `2d`).');
    }
    if (durationMs > MAX_TIMEOUT_MS) throw userError('A mute can last at most 28 days.');

    const reason = await pickReason(args);

    if (member.isCommunicationDisabled()) throw userError('This user is already muted.');

    await withLock(`mute:${member.id}`, 'mute', async () => {
      const infraction = await timeoutMember({
        guild: message.guild,
        member,
        actor: actorFromUser(message.author),
        reason,
        durationMs
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.warn)
            .setDescription(`<@${member.id}> has been **muted** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
