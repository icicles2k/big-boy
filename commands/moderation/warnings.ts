import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message, type User } from 'discord.js';
import { userError } from '../../lib/errors/userError';
import { TYPE_LABEL } from '../../lib/moderation/embeds';
import { isExpired, listInfractions } from '../../lib/moderation/infractions';
import { getExecutor, pickUser } from '../../lib/moderation/targets';
import { isStaff } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { truncate } from '../../lib/utils/common';
import { paginate } from '../../lib/utils/paginate';

const PER_PAGE = 10;

export class WarningsCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'warnings',
      description:
        "Shows a user's infractions (strikes). Anyone can view their own; staff can view anyone's. Add --all to include expired ones.",
      category: 'moderation',
      aliases: ['warns', 'modlogs', 'strikes', 'infractions'],
      flags: ['all'],
      usage: 'warnings [user: User] [--all]',
      examples: ['warnings 792168652563808306', 'warnings 792168652563808306 --all']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const includeExpired = args.getFlags('all');
    const staff = isStaff(await getExecutor(message));

    const target: User = args.finished ? message.author : await pickUser(args, 'view');
    if (!staff && target.id !== message.author.id) throw userError('You can only view your own infractions.');

    const infractions = await listInfractions(message.guild.id, target.id, includeExpired);

    if (infractions.length === 0) {
      const who = target.id === message.author.id ? 'You have' : `${target.username} has`;
      await message.reply(`${who} no strikes.`);
      return;
    }

    const pages: EmbedBuilder[] = [];
    for (let i = 0; i < infractions.length; i += PER_PAGE) {
      const embed = new EmbedBuilder()
        .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
        .setDescription(`${includeExpired ? 'All' : 'Active'} infractions for <@${target.id}>`);

      for (const infraction of infractions.slice(i, i + PER_PAGE)) {
        const moderator = staff ? `Moderator: ${infraction.moderatorName}` : 'Moderator: Hidden';
        const issued = `<t:${Math.floor(infraction.issuedAt.getTime() / 1000)}:R>`;
        const expired = isExpired(infraction) ? ' *(expired)*' : '';

        embed.addFields({
          name: truncate(`ID: ${infraction.id} | ${moderator}`, 256),
          value: truncate(`**${TYPE_LABEL[infraction.type]}** - ${infraction.reason} - ${issued}${expired}`, 1024)
        });
      }
      pages.push(embed);
    }

    await paginate(message, pages);
  }
}
