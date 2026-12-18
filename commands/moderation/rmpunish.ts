import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { buildDmEmbed } from '../../lib/moderation/embeds';
import { deleteAllForUser, deleteInfraction, findInfraction, listInfractions } from '../../lib/moderation/infractions';
import { liftNote, liftPunishment } from '../../lib/moderation/lift';
import { sendDm, sendToModLog } from '../../lib/moderation/modlog';
import { getExecutor, pickUser } from '../../lib/moderation/targets';
import { isSenior } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural, truncate } from '../../lib/utils/common';
import { successEmbed, sendTemporary } from '../../lib/utils/embeds';
import { confirmPrompt } from '../../lib/utils/prompts';

export class RemoveInfractionCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rmpunish',
      description:
        'Removes an infraction. Senior staff remove it instantly; other staff must confirm. Senior staff can use --all with a user to remove every infraction. Add --silent to skip the DM.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['rminfraction', 'removeinfraction', 'removepunish'],
      flags: ['all', 'silent'],
      usage: 'rmpunish [ID: String] [--silent]  |  rmpunish [user: User] --all [--silent]',
      examples: ['rmpunish K7M2QX9P', 'rmpunish 792168652563808306 --all --silent']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const { guild, client } = message;
    const all = args.getFlags('all');
    const silent = args.getFlags('silent');
    const senior = isSenior(await getExecutor(message));

    if (all) {
      if (!senior) throw userError('Only senior staff can remove every infraction from a user.');

      const user = await pickUser(args, 'remove infractions from');
      const infractions = await listInfractions(guild.id, user.id, true);
      if (infractions.length === 0) throw userError('This user has no strikes.');

      const confirmed = await confirmPrompt(
        message,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle('Continue?')
          .setDescription(`This will permanently delete **${plural(infractions.length, 'infraction')}** for <@${user.id}>.`)
      );
      if (!confirmed) return sendTemporary(message, 'Cancelled.', 2000);

      // End any mute or ban that is still running before the records disappear.
      const lifted = new Set<string>();
      for (const infraction of infractions) {
        const result = await liftPunishment(guild, infraction, `All infractions removed by ${message.author.username}`);
        if (result === 'unmuted' || result === 'unbanned' || result === 'failed') lifted.add(result);
      }
      const note = [...lifted].map((result) => liftNote(result as never)).join('');

      const count = await deleteAllForUser(guild.id, user.id);
      await message.delete().catch(noop);
      await message.channel.send({ embeds: [successEmbed(`Removed \`${count}\` infraction(s).${note}`)] });

      await sendToModLog(
        guild,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle('Infractions removed')
          .addFields(
            { name: 'User', value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
            { name: 'Removed by', value: `<@${message.author.id}>`, inline: true },
            { name: 'Amount', value: String(count) }
          )
          .setTimestamp()
      );

      if (!silent) {
        await sendDm(
          user,
          new EmbedBuilder()
            .setColor(Colors.success)
            .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
            .setTitle(`Your infractions were removed in ${guild.name}`)
            .setDescription(`${plural(count, 'infraction')} ${count === 1 ? 'was' : 'were'} removed from your record.`)
            .setTimestamp()
        );
      }
      return;
    }

    if (args.finished) throw userError('Please provide an infraction ID.');
    const id = await args.pick('string');

    const infraction = await findInfraction(guild.id, id);
    if (!infraction) throw userError('No infraction found with this ID.');

    if (!senior) {
      const confirmed = await confirmPrompt(
        message,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle('Continue?')
          .setDescription(
            'Running this command will permanently delete this infraction. If you have been given permission from a higher up, press Confirm within `30 seconds`.'
          )
      );
      if (!confirmed) return sendTemporary(message, 'Cancelled or timed out.', 2000);
    }

    const lifted = await liftPunishment(guild, infraction, `Infraction ${infraction.id} removed by ${message.author.username}`);
    await deleteInfraction(infraction.id);
    await message.channel.send({ embeds: [successEmbed(`Infraction removed.${liftNote(lifted)}`)] });

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle(`Infraction removed | Case ${infraction.id}`)
        .addFields(
          { name: 'User', value: `<@${infraction.userId}> (${infraction.username}, \`${infraction.userId}\`)`, inline: true },
          { name: 'Removed by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Original reason', value: truncate(infraction.reason, 1000) },
          ...(lifted === 'unmuted' || lifted === 'unbanned'
            ? [{ name: 'Punishment lifted', value: lifted === 'unmuted' ? 'Mute ended' : 'Ban ended' }]
            : [])
        )
        .setTimestamp()
    );

    if (!silent) {
      const user = await client.users.fetch(infraction.userId).catch(() => null);
      if (user) {
        await sendDm(
          user,
          new EmbedBuilder()
            .setColor(Colors.success)
            .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
            .setTitle(`One of your infractions was removed in ${guild.name}`)
            .addFields({ name: 'ID', value: infraction.id, inline: true })
            .setTimestamp()
        );
      }
    }
  }
}
