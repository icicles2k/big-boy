import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { actorFromUser, noteMember } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

export class NoteCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'note',
      description: 'Adds a note to a member. Notes never expire and are sent to the member.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['n', 'ss'],
      usage: 'note [user: User] <...reason: String>',
      examples: ['note 792168652563808306 abusing gw perms']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'note');
    assertCanModerate(executor, member, 'note', null);
    const reason = await pickReason(args);

    await withLock(`note:${member.id}`, 'note', async () => {
      const infraction = await noteMember({
        guild: message.guild,
        member,
        actor: actorFromUser(message.author),
        reason
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.success)
            .setDescription(`Added a note for <@${member.id}> | \`${infraction.id}\``)
        ]
      });
    });
  }
}
