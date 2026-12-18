import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { approveWord, findPendingWord } from '../../lib/automod/wordQueue';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class ApproveCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'approve',
      description: 'Approves a suggested word or phrase so the automod starts using it. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      usage: 'approve [ID: String]',
      examples: ['approve K7M2QX9P']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const id = await args.pickResult('string');
    if (id.isErr()) throw userError('You must provide the ID of the word (see `viewlist`).');
    const entry = await findPendingWord(message.guild.id, id.unwrap());
    if (!entry) throw userError('No suggested word was found with that ID.');

    const result = await approveWord(entry, message.author.id);
    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [successEmbed(result === 'added' ? 'Approved. The word is now on the filter.' : 'That word was already on the filter, so I just cleared the suggestion.')]
    });
  }
}
