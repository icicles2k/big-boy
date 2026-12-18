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

export class ApproveAllLinksCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'approvealllinks',
      description: 'Approves every queued link and whitelists all of their domains. Senior staff only.',
      category: 'manager',
      staffOnly: true
    });
  }

  public override async messageRun(message: Message<true>) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const pending = await linkService.pending(message.guild.id);
    if (pending.length === 0) throw userError('There are no links waiting for review.');

    const domains = [...new Set(pending.map((entry) => entry.domain))];
    const confirmed = await confirmPrompt(
      message,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Approve every queued link?')
        .setDescription(`This whitelists **${plural(domains.length, 'domain')}**:\n${domains.slice(0, 15).map((d) => `\`${d}\``).join(', ')}${domains.length > 15 ? ', ...' : ''}`)
    );
    if (!confirmed) {
      await message.channel.send('Cancelled.').catch(noop);
      return;
    }

    const approved = await linkService.approveAll(message.guild.id, message.author.id);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Approved and whitelisted **${plural(approved.length, 'domain')}**.`)] });
  }
}
