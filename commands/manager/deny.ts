import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { denyWord, findPendingWord } from '../../lib/automod/wordQueue';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class DenyCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'deny',
      description: 'Denies a suggested word or phrase and removes it from the queue. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      usage: 'deny [ID: String]',
      examples: ['deny K7M2QX9P']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const id = await args.pickResult('string');
    if (id.isErr()) throw userError('You must provide the ID of the word (see `viewlist`).');
    const entry = await findPendingWord(message.guild.id, id.unwrap());
    if (!entry) throw userError('No suggested word was found with that ID.');

    await denyWord(entry);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed('Denied. The suggestion was removed.')] });
  }
}
