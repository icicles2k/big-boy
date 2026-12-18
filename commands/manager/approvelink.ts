import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService } from '../../lib/automod/links';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class ApproveLinkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'approvelink',
      description: 'Approves a queued link. Its domain is added to the whitelist. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      usage: 'approvelink [ID: String]',
      examples: ['approvelink K7M2QX9P']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const id = await args.pickResult('string');
    if (id.isErr()) throw userError('You must provide the ID of the link (see `viewlinks`).');
    const entry = await linkService.findPending(message.guild.id, id.unwrap());
    if (!entry) throw userError('No queued link was found with that ID.');

    const cleared = await linkService.approve(entry, message.author.id);
    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [successEmbed(`Approved **${entry.domain}**. It is now on the whitelist (cleared ${cleared} queued link${cleared === 1 ? '' : 's'}).`)]
    });
  }
}
