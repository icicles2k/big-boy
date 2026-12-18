import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { addRule, editRule, formatRule, listRules, removeRule } from '../../lib/guildContent';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { linePages, paginate } from '../../lib/utils/paginate';

const MAX_RULE_LENGTH = 1500;

export class RulesCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'rules',
      description: 'Shows the server rules. Senior staff can also add, edit and remove rules.',
      category: 'manager',
      staffOnly: true,
      usage: 'rules  |  rules add [text]  |  rules edit [number] [text]  |  rules remove [number]',
      examples: ['rules', 'rules add Be kind to each other.', 'rules edit 3 No spamming.', 'rules remove 8']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const action = args.finished ? 'list' : (await args.pick('string')).toLowerCase();

    if (action === 'list') {
      const rules = await listRules(message.guild.id);
      if (rules.length === 0) throw userError('There are no rules yet.');
      await paginate(message, linePages('Server rules', rules.map(formatRule), Colors.error, 5));
      return;
    }

    const executor = await seniorOnly(message);
    if (!executor) return;
    const guildId = message.guild.id;

    const readText = async () => {
      const result = await args.restResult('string');
      const text = result.isOk() ? result.unwrap().trim() : '';
      if (!text) throw userError('You must provide the rule text.');
      if (text.length > MAX_RULE_LENGTH) throw userError(`That rule is too long (${text.length}/${MAX_RULE_LENGTH} characters).`);
      return text;
    };
    const readNumber = async () => {
      const result = await args.pickResult('integer', { minimum: 1 });
      if (result.isErr()) throw userError('You must provide a valid rule number.');
      return result.unwrap();
    };

    if (action === 'add') {
      const number = await addRule(guildId, await readText());
      await reply(message, `Added rule **${number}**.`);
    } else if (action === 'edit') {
      const number = await readNumber();
      const ok = await editRule(guildId, number, await readText());
      if (!ok) throw userError(`There is no rule ${number}.`);
      await reply(message, `Updated rule **${number}**.`);
    } else if (action === 'remove' || action === 'rm') {
      const number = await readNumber();
      if (!(await removeRule(guildId, number))) throw userError(`There is no rule ${number}.`);
      await reply(message, `Removed rule **${number}**. The rules after it moved up one number.`);
    } else {
      throw userError('Unknown action. Use `add`, `edit`, `remove`, or nothing to list the rules.');
    }
  }
}

async function reply(message: Message<true>, text: string): Promise<void> {
  await message.delete().catch(noop);
  await message.channel.send({ embeds: [successEmbed(text)] });
}
