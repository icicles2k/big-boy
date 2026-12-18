import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { actorFromUser, banUser } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickReason, pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class BanCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'ban',
      description: "Bans a user from the server and deletes their last 24 hours of messages. Works on users who already left.",
      category: 'moderation',
      staffOnly: true,
      aliases: ['b'],
      usage: 'ban [user: User] <...reason: String>',
      examples: ['ban 792168652563808306 5 strikes']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const { guild } = message;

    const user = await pickUser(args, 'ban');
    const member = await guild.members.fetch(user.id).catch(() => null);

    if (member) {
      assertCanModerate(executor, member, 'ban', 'bannable');
    } else if (user.id === executor.id) {
      throw userError('You cannot ban yourself.');
    }

    const reason = await pickReason(args);

    const existingBan = await guild.bans.fetch({ user: user.id, force: true }).catch(() => null);
    if (existingBan) throw userError('This member is already banned.');

    await withLock(`ban:${user.id}`, 'ban', async () => {
      const infraction = await banUser({
        guild,
        user,
        inGuild: member !== null,
        actor: actorFromUser(message.author),
        reason,
        deleteMessageSeconds: 24 * 60 * 60
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.error)
            .setDescription(`<@${user.id}> has been **banned** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
