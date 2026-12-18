import type { Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { linkService } from '../../lib/automod/links';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { confirmPrompt } from '../../lib/utils/prompts';

export class DenyAllLinksCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'denyalllinks',
      description: 'Denies every queued link and clears the queue. Senior staff only.',
      category: 'manager',
      staffOnly: true
    });
  }

  public override async messageRun(message: Message<true>) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const pending = await linkService.pending(message.guild.id);
    if (pending.length === 0) throw userError('There are no links waiting for review.');

    const confirmed = await confirmPrompt(
      message,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Deny every queued link?')
        .setDescription(`This clears **${plural(pending.length, 'queued link')}**.`)
    );
    if (!confirmed) {
      await message.channel.send('Cancelled.').catch(noop);
      return;
    }

    const count = await linkService.denyAll(message.guild.id);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Denied **${plural(count, 'link')}**.`)] });
  }
}
