import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { getExecutor } from '../../lib/moderation/targets';
import { isTrial } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { sendTemporary } from '../../lib/utils/embeds';
import { confirmPrompt } from '../../lib/utils/prompts';

const MAX_SLOWMODE = 21_600;
const TRIAL_LIMIT = 45;

export class SlowmodeCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'slowmode',
      description: "Shows or sets this channel's slowmode (in seconds). Use +10 or -10 to adjust it.",
      category: 'moderation',
      staffOnly: true,
      aliases: ['sm'],
      usage: 'slowmode [seconds: Number | +seconds | -seconds]',
      examples: ['slowmode 30', 'slowmode +10', 'slowmode 0']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const { channel } = message;
    if (!('setRateLimitPerUser' in channel)) throw userError('Slowmode cannot be changed in this channel.');

    const current = channel.rateLimitPerUser ?? 0;
    const input = await args.pickResult('string');

    if (input.isErr()) {
      await channel.send(`The current slowmode is **${current}** ${current === 1 ? 'second' : 'seconds'}.`);
      return;
    }

    const text = input.unwrap();
    let seconds: number;
    if (/^[+-]\d+$/.test(text)) seconds = current + Number.parseInt(text, 10);
    else if (/^\d+$/.test(text)) seconds = Number.parseInt(text, 10);
    else throw userError('Please provide a valid number of seconds to set the slowmode to.');

    if (seconds < 0 || seconds > MAX_SLOWMODE) {
      throw userError(`The slowmode must be between 0 and ${MAX_SLOWMODE} seconds.`);
    }

    if (isTrial(await getExecutor(message)) && seconds > TRIAL_LIMIT) {
      const confirmed = await confirmPrompt(
        message,
        new EmbedBuilder()
          .setColor(Colors.warn)
          .setTitle('Continue?')
          .setDescription(
            `You are restricted to \`${TRIAL_LIMIT} seconds\` as trial staff. If you've received permission from a higher up, press Confirm within \`30 seconds\`.`
          )
      );
      if (!confirmed) return sendTemporary(message, 'Cancelled or timed out.', 2000);
    }

    await channel.setRateLimitPerUser(seconds, `Slowmode changed by ${message.author.username}`);
    await channel.send(
      seconds === 0
        ? 'Slowmode has been turned off, good luck!'
        : `Slowmode set to \`${seconds}\` ${seconds === 1 ? 'second' : 'seconds'}.`
    );
  }
}
