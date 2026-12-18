import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { normalizeWord, validateWord, wordFilter } from '../../lib/automod/wordFilter';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { sendTemporary } from '../../lib/utils/embeds';

export class RemoveWordCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rmword',
      description: 'Removes a word or phrase from the automod filter.',
      category: 'manager',
      ownerOnly: true,
      aliases: ['removeword'],
      usage: 'rmword [word: String]',
      examples: ['rmword badword']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const input = await args.restResult('string');
    if (input.isErr()) throw userError('You must provide a word or phrase to remove.');

    const word = normalizeWord(input.unwrap());
    const problem = validateWord(word);
    if (problem) throw userError(problem);

    // The command message contains the word, so remove it right away.
    await message.delete().catch(noop);

    const removed = await wordFilter.remove(word);
    if (!removed) throw userError(`||${word}|| is not on the filter list.`);

    await sendTemporary(message, `Removed ||${word}|| from the filter list.`, 5000);
  }
}
