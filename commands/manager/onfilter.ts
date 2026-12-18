import type { Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { wordFilter } from '../../lib/automod/wordFilter';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { paginate } from '../../lib/utils/paginate';

const PAGE_LIMIT = 3000;

/** Splits "||word||, ||word||, ..." into blocks that fit in one embed. */
function chunk(words: string[]): string[] {
  const blocks: string[] = [];
  let current = '';
  for (const word of words) {
    const piece = `||${word}||`;
    if (current && current.length + piece.length + 2 > PAGE_LIMIT) {
      blocks.push(current);
      current = '';
    }
    current += current ? `, ${piece}` : piece;
  }
  if (current) blocks.push(current);
  return blocks;
}

export class OnFilterCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'onfilter',
      description: 'Shows every word on the automod filter (hidden behind spoilers).',
      category: 'manager',
      ownerOnly: true,
      aliases: ['filterlist', 'words']
    });
  }

  public override async messageRun(message: Message<true>) {
    const words = await wordFilter.list();
    if (words.length === 0) throw userError('The filter list is empty.');

    const severe = words.filter((entry) => entry.severity === 'SEVERE').map((entry) => entry.word);
    const filtered = words.filter((entry) => entry.severity === 'FILTERED').map((entry) => entry.word);

    const pages: EmbedBuilder[] = [];
    const addPages = (label: string, list: string[]) => {
      chunk(list).forEach((block, index) => {
        pages.push(
          new EmbedBuilder()
            .setColor(Colors.warn)
            .setTitle(`Automod word filter (${words.length} words)`)
            .setDescription(`**${label}${index > 0 ? ' (continued)' : ''}**\n${block}`)
        );
      });
    };

    addPages(`Severe - instant mute (${severe.length})`, severe);
    addPages(`Filtered - warn (${filtered.length})`, filtered);

    await paginate(message, pages);
  }
}
