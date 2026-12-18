import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { pendingWords } from '../../lib/automod/wordQueue';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { linePages, paginate } from '../../lib/utils/paginate';

export class ViewListCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'viewlist',
      description: 'Shows the words and phrases waiting for approval. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      aliases: ['pendingwords']
    });
  }

  public override async messageRun(message: Message<true>) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const pending = await pendingWords(message.guild.id);
    if (pending.length === 0) throw userError('There are no words waiting for approval.');

    const lines = pending.map(
      (entry) => `\`${entry.id}\` ||${entry.word}|| (${entry.severity === 'SEVERE' ? 'severe' : 'filtered'}) by <@${entry.suggestedBy}>`
    );
    await paginate(message, linePages(`Words waiting for approval (${pending.length})`, lines, Colors.info, 8));
  }
}
