import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { clearAlts } from '../../lib/moderation/alts';
import { seniorOnly } from '../../lib/moderation/guards';
import { sendToModLog } from '../../lib/moderation/modlog';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, plural } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class ClearAltsCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'clearalts',
      description: 'Removes every alt link that involves a user. Senior staff only.',
      category: 'alts',
      staffOnly: true,
      usage: 'clearalts [user: User]',
      examples: ['clearalts 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await seniorOnly(message);
    if (!executor) return;

    const user = await pickUser(args, 'clear the alts of');
    const count = await clearAlts(message.guild.id, user.id);
    if (count === 0) throw userError(`**${user.username}** has no linked accounts.`);

    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [successEmbed(`Removed ${plural(count, 'alt link')} for <@${user.id}>.`)],
      allowedMentions: { parse: [] }
    });
    await sendToModLog(
      message.guild,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Alt links cleared')
        .addFields(
          { name: 'User', value: `<@${user.id}> (${user.username}, \`${user.id}\`)`, inline: true },
          { name: 'Cleared by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Links removed', value: String(count), inline: true }
        )
        .setTimestamp()
    );
  }
}
