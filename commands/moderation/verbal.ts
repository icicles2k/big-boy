import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { actorFromUser, warnMember } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class VerbalCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'verbal',
      description: 'Issues a warning that expires after 1 day. Works exactly like warn otherwise.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['verbalwarn', 'vw'],
      usage: 'verbal [user: User] <...reason: String>',
      examples: ['verbal 792168652563808306 being loud in voice chat']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'warn');
    assertCanModerate(executor, member, 'warn', null);
    const reason = await pickReason(args);

    await withLock(`warn:${member.id}`, 'warn', async () => {
      const infraction = await warnMember({
        guild: message.guild,
        member,
        actor: actorFromUser(message.author),
        reason,
        expiresInDays: 1
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.warn)
            .setDescription(`<@${member.id}> has been **warned** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
