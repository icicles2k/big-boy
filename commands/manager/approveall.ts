import type { Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { approveAllWords, pendingWords } from '../../lib/automod/wordQueue';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { confirmPrompt } from '../../lib/utils/prompts';

export class ApproveAllCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'approveall',
      description: 'Approves every suggested word or phrase in the queue. Senior staff only.',
      category: 'manager',
      staffOnly: true
    });
  }

  public override async messageRun(message: Message<true>) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const pending = await pendingWords(message.guild.id);
    if (pending.length === 0) throw userError('There are no words waiting for approval.');

    const confirmed = await confirmPrompt(
      message,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Approve every suggested word?')
        .setDescription(`This affects **${plural(pending.length, 'suggested word')}**.`)
    );
    if (!confirmed) {
      await message.channel.send('Cancelled.').catch(noop);
      return;
    }

    const count = await approveAllWords(message.guild.id, message.author.id);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Approved **${plural(count, 'word')}**.`)] });
  }
}
