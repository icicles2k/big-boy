import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { findAlts, linkAlts } from '../../lib/moderation/alts';
import { sendToModLog } from '../../lib/moderation/modlog';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class AltCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'alt',
      description: 'Shows the alternate accounts staff linked to a user, or links two accounts together when you give a second user.',
      category: 'alts',
      staffOnly: true,
      aliases: ['alts'],
      usage: 'alt [user: User] [other account: User]',
      examples: ['alt 792168652563808306', 'alt 792168652563808306 1537241823267791008']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const { guild, client } = message;
    const user = await pickUser(args, 'look up the alts of');

    if (!args.finished) {
      const other = await pickUser(args, 'link');
      if (other.id === user.id) throw userError('You cannot link an account to itself.');

      const linked = await linkAlts(guild.id, user.id, other.id, message.author.id);
      if (!linked) throw userError('Those accounts are already linked.');

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [successEmbed(`Linked <@${user.id}> and <@${other.id}> as alternate accounts.`)],
        allowedMentions: { parse: [] }
      });
      await sendToModLog(
        guild,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle('Alt accounts linked')
          .addFields(
            { name: 'Account 1', value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
            { name: 'Account 2', value: `<@${other.id}> (${other.username}, \`${other.id}\`)`, inline: true },
            { name: 'Linked by', value: `<@${message.author.id}>` }
          )
          .setTimestamp()
      );
      return;
    }

    const alts = await findAlts(guild.id, user.id);
    if (alts.length === 0) throw userError(`No alternate accounts are linked to **${user.username}**.`);

    const lines: string[] = [];
    for (const id of alts) {
      const alt = await client.users.fetch(id).catch(() => null);
      const inServer = await guild.members.fetch(id).then(() => true).catch(() => false);
      const banned = inServer ? false : await guild.bans.fetch({ user: id, force: true }).then(() => true).catch(() => false);
      const status = inServer ? 'in server' : banned ? 'banned' : 'not in server';
      lines.push(`<@${id}> (${alt?.username ?? 'unknown'}, \`${id}\`): ${status}`);
    }

    await message.channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle(`Alt accounts of ${user.username}`)
          .setDescription(lines.join('\n').slice(0, 4000))
      ],
      allowedMentions: { parse: [] }
    });
  }
}
