import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { getExecutor, pickMember } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, randomCode } from '../../lib/utils/common';

export class BeanCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'bean',
      description: 'Beans a member (just for fun, nothing actually happens).',
      category: 'fun',
      staffOnly: true,
      cooldownSeconds: 900,
      usage: 'bean [user: User]',
      examples: ['bean 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const member = await pickMember(args, message.guild, 'bean');

    if (member.id === executor.id) throw userError('You cannot bean yourself.');
    if (member.roles.highest.position > executor.roles.highest.position) {
      throw userError('You cannot bean the superior overlords.');
    }

    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.error)
          .setDescription(`**${member.user.username}** has been **beaned** | \`${randomCode(8)}\``)
      ]
    });
  }
}
