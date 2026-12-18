import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { actorFromUser, untimeoutMember } from '../../lib/moderation/actions';
import { pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class UnmuteCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'unmute',
      description: 'Unmutes a member.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['unshut', 'untimeout'],
      usage: 'unmute [user: User] <...reason: String>',
      examples: ['unmute 792168652563808306 auto unmute stuck']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const member = await pickMember(args, message.guild, 'unmute');
    const reason = await pickReason(args);

    if (!member.isCommunicationDisabled()) throw userError('This user is not muted.');

    await withLock(`unmute:${member.id}`, 'unmute', async () => {
      const infraction = await untimeoutMember({
        guild: message.guild,
        member,
        actor: actorFromUser(message.author),
        reason
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.success)
            .setDescription(`<@${member.id}> has been **unmuted** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
