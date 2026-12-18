import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { actorFromUser, unbanUser } from '../../lib/moderation/actions';
import { pickReason, pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class UnbanCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'unban',
      description: 'Unbans a user from the server.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['ub'],
      usage: 'unban [user: User] <...reason: String>',
      examples: ['unban 792168652563808306 appeal accepted']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const { guild } = message;

    const user = await pickUser(args, 'unban');
    const reason = await pickReason(args);

    const ban = await guild.bans.fetch({ user: user.id, force: true }).catch(() => null);
    if (!ban) throw userError('This user is not banned.');

    await withLock(`unban:${user.id}`, 'unban', async () => {
      const infraction = await unbanUser({ guild, user, actor: actorFromUser(message.author), reason });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.success)
            .setDescription(`**${user.username}** has been **unbanned** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
