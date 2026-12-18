import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { sendToModLog } from '../../lib/moderation/modlog';
import { assertCanModerate, getExecutor, pickMember } from '../../lib/moderation/targets';
import { isSenior } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class RemoveRoleCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rmrole',
      description: 'Removes a role from a member. Senior staff only.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['removerole'],
      usage: 'rmrole [user: User] [role: Role (mention, ID or name)]',
      examples: ['rmrole 792168652563808306 Event Winner', 'rmrole 792168652563808306 123456789012345678']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    // Senior staff only: everyone else just sees their message disappear.
    if (!isSenior(executor)) {
      await message.delete().catch(noop);
      return;
    }

    const member = await pickMember(args, message.guild, 'remove a role from');
    assertCanModerate(executor, member, 'remove a role from', 'manageable', { allowBots: true });

    if (args.finished) throw userError('You must provide a role to remove.');
    const roleResult = await args.restResult('role');
    if (roleResult.isErr()) throw userError('I could not find that role. Use a role mention, its ID or its exact name.');
    const role = roleResult.unwrap();

    if (role.id === message.guild.id) throw userError('You cannot remove the @everyone role.');
    if (role.managed) throw userError('That role is managed by an integration and cannot be removed by hand.');
    if (!member.roles.cache.has(role.id)) throw userError(`**${member.user.username}** does not have the **${role.name}** role.`);

    if (executor.id !== message.guild.ownerId && role.position >= executor.roles.highest.position) {
      throw userError('You cannot remove a role that is equal to or higher than your highest role.');
    }
    if (!role.editable) {
      throw userError('I cannot remove that role. Make sure my highest role is above it and that I can manage roles.');
    }

    await member.roles.remove(role, `Role removed by ${message.author.username}`);

    await message.delete().catch(noop);
    await message.channel.send({
      embeds: [successEmbed(`Removed **${role.name}** from <@${member.id}>.`)],
      allowedMentions: { parse: [] }
    });

    await sendToModLog(
      message.guild,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Role removed')
        .addFields(
          { name: 'User', value: `<@${member.id}> (${member.user.username}, \`${member.id}\`)`, inline: true },
          { name: 'Removed by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Role', value: `${role.name} (\`${role.id}\`)` }
        )
        .setTimestamp()
    );
  }
}
