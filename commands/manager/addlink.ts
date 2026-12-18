import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService, normalizeDomain } from '../../lib/automod/links';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class AddLinkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'addlink',
      description: 'Adds a domain to the link whitelist. Members can then post links to it (and its subdomains). Senior staff only.',
      category: 'manager',
      staffOnly: true,
      usage: 'addlink [domain: String]',
      examples: ['addlink tenor.com', 'addlink https://www.giphy.com/gifs']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const input = await args.pickResult('string');
    if (input.isErr()) throw userError('You must provide a domain to whitelist.');
    const domain = normalizeDomain(input.unwrap());
    if (!domain) throw userError('That is not a valid domain (eg. `tenor.com`).');

    const added = await linkService.add(domain, message.author.id);
    if (!added) throw userError(`**${domain}** is already on the whitelist.`);

    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Added **${domain}** to the link whitelist.`)] });
  }
}
