import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class AvatarCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'avatar',
      description: 'Gets the avatar of a member.',
      category: 'util',
      staffOnly: true,
      aliases: ['av'],
      usage: 'avatar [user: User]',
      examples: ['avatar 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const target = args.finished ? message.author : await pickUser(args, 'look up');

    const embed = new EmbedBuilder()
      .setAuthor({ name: `${target.username}'s Avatar`, iconURL: target.displayAvatarURL() })
      .setImage(target.displayAvatarURL({ size: 4096 }));

    await message.channel.send({ embeds: [embed] });
  }
}
