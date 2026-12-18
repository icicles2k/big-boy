import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { userError } from '../../lib/errors/userError';
import { assertCanModerate, getExecutor, pickMember } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';

export class NicknameCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'nickname',
      description: "Changes a member's nickname. Leave the nickname out to reset it.",
      category: 'moderation',
      staffOnly: true,
      aliases: ['nick'],
      usage: 'nickname [user: User] <...nickname: String>',
      examples: ['nickname 792168652563808306 Cool Name', 'nickname 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'change the nickname of');
    assertCanModerate(executor, member, 'change the nickname of', 'manageable', { allowBots: true });

    const nickname = (await args.restResult('string')).unwrapOr('').trim();
    if (nickname.length > 32) throw userError('Nicknames can be at most 32 characters long.');

    await member.setNickname(nickname || null, `Changed by ${message.author.username}`);
    await message.delete().catch(noop);

    await message.channel.send(
      nickname ? `Nickname set to \`${nickname}\`.` : `Nickname for **${member.user.username}** reset.`
    );
  }
}
