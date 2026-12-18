import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { sendDm } from '../../lib/moderation/modlog';
import { assertCanModerate, getExecutor, pickMember } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, randomCode, truncate } from '../../lib/utils/common';

export class ModerateCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'moderate',
      description: "Moderates a member's nickname (replaces it with a generic one) and tells them why it may have happened.",
      category: 'moderation',
      staffOnly: true,
      aliases: ['mod', 'modnick'],
      usage: 'moderate [user: User] <...reason: String>',
      examples: ['moderate 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    const member = await pickMember(args, message.guild, 'moderate the nickname of');
    assertCanModerate(executor, member, "moderate the nickname of", 'manageable');

    const reason = (await args.restResult('string')).unwrapOr('').trim();
    const moderatedNickname = `Moderated Nickname ${randomCode(7)}`;

    await member.setNickname(
      moderatedNickname,
      truncate(`Nickname moderated by ${message.author.username}${reason ? `: ${reason}` : ''}`, 512)
    );
    await message.delete().catch(noop);
    await message.channel.send(`Moderated name to \`${moderatedNickname}\`.`);

    await sendDm(
      member.user,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setAuthor({ name: 'Nickname Moderated', iconURL: member.displayAvatarURL() })
        .setDescription(
          `Your nickname has been moderated in ${message.guild.name}. If you would like to change it, you may DM a staff member.`
        )
        .addFields({
          name: 'Possible Reasons',
          value:
            '- Your name was in violation of rule 5.\n- Your name was not typeable on a standard English QWERTY keyboard.\n- Your name was too long/short.'
        })
        .setTimestamp()
    );
  }
}
