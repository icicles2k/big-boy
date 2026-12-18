import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { actorFromUser, kickMember } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class KickCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'kick',
      description: 'Kicks a member from the server. They can rejoin with an invite.',
      category: 'moderation',
      staffOnly: true,
      usage: 'kick [user: User] <...reason: String>',
      examples: ['kick 792168652563808306 Advertising in DMs']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'kick');
    assertCanModerate(executor, member, 'kick', 'kickable');
    const reason = await pickReason(args);

    await withLock(`kick:${member.id}`, 'kick', async () => {
      const infraction = await kickMember({ guild: message.guild, member, actor: actorFromUser(message.author), reason });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [new EmbedBuilder().setColor(Colors.error).setDescription(`<@${member.id}> has been **kicked** | \`${infraction.id}\``)],
        allowedMentions: { parse: [] }
      });
    });
  }
}
