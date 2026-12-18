import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { formatRule, listRules } from '../../lib/guildContent';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

const USER_MENTION_OR_ID = /^(?:<@!?)?(\d{17,20})>?$/;

export class RuleCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rule',
      description: 'Shows a specific rule, optionally mentioning a member.',
      category: 'util',
      staffOnly: true,
      usage: 'rule <user: User> [rule: Number]',
      examples: ['rule 3', 'rule 792168652563808306 3']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const rules = await listRules(message.guild.id);
    const max = rules.length;
    const invalid = () => userError(`Invalid rule. Please provide a number between 1 and ${max}.`);

    if (args.finished) throw invalid();
    const first = await args.pick('string');
    const second = args.finished ? null : await args.pick('string');

    let targetId: string | null = null;
    let ruleNumber: number;

    if (second !== null) {
      const match = USER_MENTION_OR_ID.exec(first);
      if (!match) throw userError('You must provide a valid user ID or mention.');
      targetId = match[1];
      ruleNumber = Number.parseInt(second, 10);
    } else {
      ruleNumber = Number.parseInt(first, 10);
    }

    const rule = rules.find((entry) => entry.number === ruleNumber);
    if (!rule) throw invalid();
    const text = formatRule(rule);

    const embed = new EmbedBuilder().setColor(Colors.error).setDescription(text);
    await message.channel.send({
      content: targetId ? `<@${targetId}>` : undefined,
      embeds: [embed],
      allowedMentions: { users: targetId ? [targetId] : [] }
    });
  }
}
