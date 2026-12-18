import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { MAX_AFK_REASON, setAfk } from '../../lib/afk';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class AfkCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'afk',
      description: 'Marks you as away. People who mention you are told, and it clears when you send a message.',
      category: 'afk',
      cooldownSeconds: 5,
      usage: 'afk [reason: String]',
      examples: ['afk', 'afk Eating dinner']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const result = await args.restResult('string');
    const reason = (result.isOk() ? result.unwrap() : '').replace(/\s+/g, ' ').trim() || 'AFK';

    if (reason.length > MAX_AFK_REASON) {
      throw userError(`Your reason is too long (${reason.length}/${MAX_AFK_REASON} characters).`);
    }

    await setAfk(message.guild.id, message.author.id, reason);
    await message.reply({ content: `I set your AFK: ${reason}`, allowedMentions: { parse: [], repliedUser: false } });
  }
}
