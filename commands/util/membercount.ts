import type { Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class MemberCountCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'membercount',
      description: 'Shows how many members are in this server.',
      category: 'util',
      aliases: ['members']
    });
  }

  public override async messageRun(message: Message<true>) {
    const members = await message.guild.members.fetch();
    const total = members.size;
    const bots = members.filter((member) => member.user.bot).size;

    const embed = new EmbedBuilder()
      .setColor(Colors.success)
      .setAuthor({ name: 'Member Count', iconURL: message.client.user.displayAvatarURL() })
      .setDescription(
        `${total === 1 ? 'There is **1** member' : `There are **${total}** members`} in this server.\n**Humans:** ${total - bots}\n**Bots:** ${bots}`
      );

    await message.channel.send({ embeds: [embed] });
  }
}
