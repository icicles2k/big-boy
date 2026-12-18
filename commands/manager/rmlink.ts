import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService, normalizeDomain } from '../../lib/automod/links';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class RemoveLinkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rmlink',
      description: 'Removes a domain from the link whitelist. Senior staff only.',
      category: 'manager',
      staffOnly: true,
      aliases: ['removelink'],
      usage: 'rmlink [domain: String]',
      examples: ['rmlink tenor.com']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const input = await args.pickResult('string');
    if (input.isErr()) throw userError('You must provide a domain to remove.');
    const domain = normalizeDomain(input.unwrap());
    if (!domain) throw userError('That is not a valid domain (eg. `tenor.com`).');

    const removed = await linkService.remove(domain);
    if (!removed) throw userError(`**${domain}** is not on the whitelist.`);

    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Removed **${domain}** from the link whitelist.`)] });
  }
}
