import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { prisma } from '../../lib/database/prisma';
import { userError } from '../../lib/errors/userError';
import { clearAlts } from '../../lib/moderation/alts';
import { seniorOnly } from '../../lib/moderation/guards';
import { deleteAllForUser, listInfractions } from '../../lib/moderation/infractions';
import { liftPunishment } from '../../lib/moderation/lift';
import { sendToModLog } from '../../lib/moderation/modlog';
import { pickUser } from '../../lib/moderation/targets';
import { isOwner } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { confirmPrompt } from '../../lib/utils/prompts';

export class WipeCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'wipe',
      description:
        "Clears a user's whole record: every infraction and note, staff strikes and alt links. Any mute or ban that is still running is lifted too. Senior staff only.",
      category: 'manager',
      staffOnly: true,
      usage: 'wipe [user: User]',
      examples: ['wipe 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const { guild } = message;
    const user = await pickUser(args, 'wipe the record of');
    if (user.id === message.author.id && !isOwner(message.author.id)) throw userError('You cannot wipe your own record.');

    const infractions = await listInfractions(guild.id, user.id, true);
    const strikes = await prisma.staffStrike.count({ where: { guildId: guild.id, userId: user.id } });
    const alts = await prisma.altLink.count({ where: { guildId: guild.id, OR: [{ userId: user.id }, { altId: user.id }] } });
    if (infractions.length === 0 && strikes === 0 && alts === 0) throw userError('This user has no record to wipe.');

    const confirmed = await confirmPrompt(
      message,
      new EmbedBuilder()
        .setColor(Colors.error)
        .setTitle('Wipe this record?')
        .setDescription(
          `This permanently deletes **${plural(infractions.length, 'infraction')}**, **${plural(strikes, 'staff strike')}** and **${plural(alts, 'alt link')}** for <@${user.id}>, and ends any mute or ban that is still running. This cannot be undone.`
        )
    );
    if (!confirmed) {
      await message.channel.send('Cancelled.').catch(noop);
      return;
    }

    let lifted = 0;
    for (const infraction of infractions) {
      const result = await liftPunishment(guild, infraction, `Record wiped by ${message.author.username}`);
      if (result === 'unmuted' || result === 'unbanned') lifted++;
    }
    await deleteAllForUser(guild.id, user.id);
    await prisma.staffStrike.deleteMany({ where: { guildId: guild.id, userId: user.id } });
    await clearAlts(guild.id, user.id);

    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [successEmbed(`Wiped the record of <@${user.id}>.${lifted ? ` Lifted ${plural(lifted, 'running punishment')}.` : ''}`)],
      allowedMentions: { parse: [] }
    });

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.error)
        .setTitle('Record wiped')
        .addFields(
          { name: 'User', value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
          { name: 'Wiped by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Removed', value: `${plural(infractions.length, 'infraction')}, ${plural(strikes, 'staff strike')}, ${plural(alts, 'alt link')}` }
        )
        .setTimestamp()
    );
  }
}
