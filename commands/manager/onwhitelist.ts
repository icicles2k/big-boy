import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService } from '../../lib/automod/links';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { linePages, paginate } from '../../lib/utils/paginate';

export class OnWhitelistCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'onwhitelist',
      description: 'Shows every domain on the link whitelist.',
      category: 'manager',
      staffOnly: true,
      aliases: ['whitelist']
    });
  }

  public override async messageRun(message: Message<true>) {
    const domains = await linkService.list();
    if (domains.length === 0) throw userError('The link whitelist is empty.');

    await paginate(message, linePages(`Link whitelist (${domains.length})`, domains.map((domain) => `\`${domain}\``), Colors.info, 20));
  }
}
