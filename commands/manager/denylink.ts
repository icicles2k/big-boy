import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService } from '../../lib/automod/links';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class DenyLinkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'denylink',
      description: 'Denies a queued link and removes it from the queue. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      usage: 'denylink [ID: String]',
      examples: ['denylink K7M2QX9P']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const id = await args.pickResult('string');
    if (id.isErr()) throw userError('You must provide the ID of the link (see `viewlinks`).');
    const entry = await linkService.findPending(message.guild.id, id.unwrap());
    if (!entry) throw userError('No queued link was found with that ID.');

    await linkService.deny(entry);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Denied the link to **${entry.domain}**.`)] });
  }
}
