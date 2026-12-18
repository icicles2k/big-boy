import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { linkService } from '../../lib/automod/links';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { linePages, paginate } from '../../lib/utils/paginate';

export class ViewLinksCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'viewlinks',
      description: 'Shows the links waiting to be approved or denied.',
      category: 'manager',
      staffOnly: true,
      aliases: ['pendinglinks']
    });
  }

  public override async messageRun(message: Message<true>) {
    const pending = await linkService.pending(message.guild.id);
    if (pending.length === 0) throw userError('There are no links waiting for review.');

    const lines = pending.map(
      (entry) => `\`${entry.id}\` **${entry.domain}** from <@${entry.userId}> in <#${entry.channelId}> <t:${Math.floor(entry.createdAt.getTime() / 1000)}:R>`
    );
    await paginate(message, linePages(`Links waiting for review (${pending.length})`, lines, Colors.info, 8));
  }
}
