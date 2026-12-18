import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { clearAfk, clearAllAfk, getAfk } from '../../lib/afk';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class ResetAfkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'resetafk',
      description: "Removes a member's AFK status. Senior staff can use --all to clear everyone's.",
      category: 'afk',
      staffOnly: true,
      flags: ['all'],
      usage: 'resetafk [user: User]  |  resetafk --all',
      examples: ['resetafk 792168652563808306', 'resetafk --all']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const guildId = message.guild.id;

    if (args.getFlags('all')) {
      const executor = await seniorOnly(message);
      if (!executor) return;

      const count = await clearAllAfk(guildId);
      await message.delete().catch(noop);
      await message.channel.send({ embeds: [successEmbed(`Cleared ${plural(count, 'AFK status', 'AFK statuses')}.`)] });
      return;
    }

    const user = await pickUser(args, 'reset the AFK of');
    if (!getAfk(guildId, user.id)) throw userError(`**${user.username}** is not AFK.`);

    await clearAfk(guildId, user.id);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Removed the AFK status of <@${user.id}>.`)], allowedMentions: { parse: [] } });
  }
}
