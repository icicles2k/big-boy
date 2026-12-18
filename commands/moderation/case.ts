import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type APIEmbedField, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { TYPE_LABEL } from '../../lib/moderation/embeds';
import { findInfraction } from '../../lib/moderation/infractions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { truncate } from '../../lib/utils/common';
import { formatDuration } from '../../lib/utils/duration';

export class InfractionInfoCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'case',
      description: "Shows the details of an infraction.",
      category: 'moderation',
      staffOnly: true,
      aliases: ['infractioninfo', 'punishinfo', 'caseinfo'],
      usage: 'case [ID: String]',
      examples: ['case K7M2QX9P']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    if (args.finished) throw userError('You must provide an infraction ID.');
    const id = await args.pick('string');

    const infraction = await findInfraction(message.guild.id, id);
    if (!infraction) throw userError('There was no infraction found with this ID.');

    const unix = (date: Date) => Math.floor(date.getTime() / 1000);

    const fields: APIEmbedField[] = [
      { name: 'Type', value: TYPE_LABEL[infraction.type], inline: true },
      { name: 'Source', value: infraction.source === 'AUTOMOD' ? 'Automod' : 'Moderator', inline: true },
      { name: 'Moderator', value: `${infraction.moderatorName} (${infraction.moderatorId})` },
      { name: 'User', value: `${infraction.username} (${infraction.userId})` },
      { name: 'Reason', value: truncate(infraction.reason, 1024) },
      { name: 'Time', value: `<t:${unix(infraction.issuedAt)}:F>` },
      { name: 'Expires', value: infraction.expiresAt ? `<t:${unix(infraction.expiresAt)}:F>` : '*Never*' }
    ];

    if (infraction.durationMs !== null) {
      fields.push({ name: 'Duration', value: formatDuration(Number(infraction.durationMs)) });
    }
    if (infraction.content) {
      fields.push({ name: 'Message', value: truncate(infraction.content, 1024) });
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.warn)
      .setAuthor({ name: `${infraction.username} (${infraction.userId})` })
      .addFields(fields)
      .setFooter({ text: `Infraction ID: ${infraction.id}` });

    await message.channel.send({ embeds: [embed] });
  }
}
