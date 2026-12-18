import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { sendDm } from '../../lib/moderation/modlog';
import { pickUser } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { sendTemporary } from '../../lib/utils/embeds';

export class SelfHarmCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'selfharm',
      description: 'Sends a member a DM with suicide and self-harm prevention hotlines.',
      category: 'util',
      staffOnly: true,
      aliases: ['suicide', 'hotline'],
      usage: 'selfharm [user: User]',
      examples: ['selfharm 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const user = await pickUser(args, 'send the resources to');
    if (user.bot) throw userError('You cannot send this to a bot.');

    const embed = new EmbedBuilder()
      .setColor(Colors.warn)
      .setTitle('Suicide and Self-Harm Prevention')
      .setDescription(
        [
          '## We want you to know you are never alone.',
          '',
          '__**Suicide/Self-Harm Immediate 24/7 Hotlines:**__',
          '[988 Suicide & Crisis Lifeline (USA)](https://988lifeline.org)',
          'Call or text: **988**',
          '',
          '[International Suicide Hotlines](https://findahelpline.com)',
          'These hotlines are made available to those who do not live in the United States. Look up the number on the list that matches the country you live in and call it. It will connect you to your country\'s suicide hotline.',
          '',
          'If you are in immediate danger, please call your local emergency number.'
        ].join('\n')
      );

    const delivered = await sendDm(user, embed);
    if (!delivered) throw userError('I could not DM this user. They may have their DMs closed.');

    await sendTemporary(message, `Sent the support resources to **${user.username}**.`, 3000);
  }
}
