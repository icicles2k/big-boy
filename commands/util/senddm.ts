import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { sendDm, sendToModLog } from '../../lib/moderation/modlog';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, truncate } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

const MAX_DM_LENGTH = 1800;

export class SendDmCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'senddm',
      description: 'Sends a user a direct message from the server staff. Every message is logged. Senior staff only.',
      category: 'util',
      staffOnly: true,
      aliases: ['dm'],
      usage: 'senddm [user: User] [...message: String]',
      examples: ['senddm 792168652563808306 Please open a ticket so we can talk.']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const user = await pickUser(args, 'message');
    if (user.bot) throw userError('You cannot send a DM to a bot.');

    const result = await args.restResult('string');
    const text = result.isOk() ? result.unwrap().trim() : '';
    if (!text) throw userError('You must provide a message to send.');
    if (text.length > MAX_DM_LENGTH) throw userError(`Your message is too long (${text.length}/${MAX_DM_LENGTH} characters).`);

    const guild = message.guild;
    const sent = await sendDm(
      user,
      new EmbedBuilder()
        .setColor(Colors.info)
        .setAuthor({ name: `Message from ${guild.name} staff`, iconURL: guild.iconURL() ?? undefined })
        .setDescription(text)
        .setTimestamp()
    );

    await message.delete().catch(noop);
    if (!sent) throw userError(`I could not DM **${user.username}**. Their DMs are closed.`);

    await message.channel.send({ embeds: [successEmbed(`Sent a DM to <@${user.id}>.`)], allowedMentions: { parse: [] } });
    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.info)
        .setTitle('Staff DM sent')
        .addFields(
          { name: 'To', value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
          { name: 'Sent by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Message', value: truncate(text, 1000) }
        )
        .setTimestamp()
    );
  }
}
