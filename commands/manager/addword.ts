import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { normalizeWord, validateWord, wordFilter } from '../../lib/automod/wordFilter';
import { suggestWord } from '../../lib/automod/wordQueue';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { sendToModLog } from '../../lib/moderation/modlog';
import { isOwner } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { sendTemporary } from '../../lib/utils/embeds';

export class AddWordCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'addword',
      description:
        'Adds a word or phrase to the automod filter. By default messages with it are deleted and the author is warned. With --severe the author is muted straight away. Bot owners add words straight away; other staff suggest them and a senior staff member approves them.',
      category: 'manager',
      staffOnly: true,
      flags: ['severe'],
      usage: 'addword [word: String] [--severe]',
      examples: ['addword badword', 'addword another bad phrase --severe']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const severe = args.getFlags('severe');

    const input = await args.restResult('string');
    if (input.isErr()) throw userError('You must provide a word or phrase to add.');

    const word = normalizeWord(input.unwrap());
    const problem = validateWord(word);
    if (problem) throw userError(problem);

    // The command message contains the word, so remove it right away.
    await message.delete().catch(noop);

    const severity = severe ? 'SEVERE' : 'FILTERED';

    if (!isOwner(message.author.id)) {
      if (await wordFilter.has(word)) throw userError(`||${word}|| is already on the filter list.`);

      const suggestion = await suggestWord({
        guildId: message.guild.id,
        word,
        severity,
        suggestedBy: message.author.id,
        suggestedByName: message.author.username
      });
      if (suggestion.status === 'duplicate') throw userError(`||${word}|| is already waiting for approval.`);

      await sendToModLog(
        message.guild,
        new EmbedBuilder()
          .setColor(Colors.info)
          .setTitle(`Word waiting for approval | ${suggestion.entry.id}`)
          .addFields(
            { name: 'Suggested by', value: `<@${message.author.id}> (${message.author.username})`, inline: true },
            { name: 'Type', value: severe ? 'Severe (mute)' : 'Filtered (warn)', inline: true },
            { name: 'Word', value: `||${word}||` }
          )
          .setFooter({ text: 'approve <ID> or deny <ID>' })
          .setTimestamp()
      );
      await sendTemporary(message, `Sent ||${word}|| for approval (ID \`${suggestion.entry.id}\`).`, 5000);
      return;
    }

    const result = await wordFilter.add(word, severity, message.author.id);

    if (result.status === 'exists') {
      throw userError(`||${word}|| is already on the ${result.severity === 'SEVERE' ? 'severe' : 'filtered'} list.`);
    }

    await sendTemporary(
      message,
      `Added ||${word}|| to the ${severe ? 'severe (instant mute)' : 'filtered (warn)'} list.`,
      5000
    );
  }
}
