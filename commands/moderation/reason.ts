import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { findInfraction, updateReason } from '../../lib/moderation/infractions';
import { sendDm, sendToModLog } from '../../lib/moderation/modlog';
import { pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { truncate } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class ReasonCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'reason',
      description: 'Edits the reason of an infraction and lets the user know.',
      category: 'moderation',
      staffOnly: true,
      usage: 'reason [infractionID: String] <...reason: String>',
      examples: ['reason K7M2QX9P Misconduct in chat.']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const { guild, client } = message;

    if (args.finished) throw userError('You must provide an infraction ID.');
    const id = await args.pick('string');
    const newReason = await pickReason(args);

    const existing = await findInfraction(guild.id, id);
    if (!existing) throw userError('Infraction not found.');

    const infraction = await updateReason(existing.id, newReason);
    await message.channel.send({ embeds: [successEmbed('Successfully updated the reason for this infraction.')] });

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.success)
        .setTitle(`Reason updated | Case ${infraction.id}`)
        .addFields(
          { name: 'User', value: `<@${infraction.userId}> (${infraction.username}, \`${infraction.userId}\`)`, inline: true },
          { name: 'Edited by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Old reason', value: truncate(existing.reason, 1000) },
          { name: 'New reason', value: truncate(newReason, 1000) }
        )
        .setTimestamp()
    );

    const user = await client.users.fetch(infraction.userId).catch(() => null);
    if (user) {
      await sendDm(
        user,
        new EmbedBuilder()
          .setColor(Colors.success)
          .setDescription(`Your infraction in ${guild.name} has been updated.`)
          .addFields({ name: 'New Reason', value: truncate(newReason, 1000) })
          .setFooter({ text: `Infraction ID: ${infraction.id}` })
      );
    }
  }
}
