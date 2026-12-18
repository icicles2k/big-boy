import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { addFaq, editFaq, listFaqs, removeFaq } from '../../lib/guildContent';
import { seniorOnly } from '../../lib/moderation/guards';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop, truncate } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { paginate } from '../../lib/utils/paginate';

export class FaqsCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'faqs',
      description: 'Shows the frequently asked questions (or one by number). Senior staff can add, edit and remove them.',
      category: 'manager',
      staffOnly: true,
      aliases: ['faq'],
      usage: 'faqs [number]  |  faqs add [question] | [answer]  |  faqs edit [number] [question] | [answer]  |  faqs remove [number]',
      examples: ['faqs', 'faqs 2', 'faqs add How do I appeal? | Fill in the appeal form.', 'faqs remove 3']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const guildId = message.guild.id;
    const first = args.finished ? 'list' : (await args.pick('string')).toLowerCase();

    if (first === 'list' || /^\d+$/.test(first)) {
      const faqs = await listFaqs(guildId);
      if (faqs.length === 0) throw userError('There are no FAQs yet.');

      if (first !== 'list') {
        const faq = faqs.find((entry) => entry.number === Number(first));
        if (!faq) throw userError(`There is no FAQ ${first}.`);
        await message.channel.send({
          embeds: [new EmbedBuilder().setColor(Colors.info).setTitle(`${faq.number}. ${faq.question}`).setDescription(faq.answer)]
        });
        return;
      }

      const pages: EmbedBuilder[] = [];
      for (let i = 0; i < faqs.length; i += 5) {
        const embed = new EmbedBuilder().setColor(Colors.info).setTitle('Frequently asked questions');
        for (const faq of faqs.slice(i, i + 5)) {
          embed.addFields({ name: truncate(`${faq.number}. ${faq.question}`, 256), value: truncate(faq.answer, 1024) });
        }
        pages.push(embed);
      }
      await paginate(message, pages);
      return;
    }

    const executor = await seniorOnly(message);
    if (!executor) return;

    /** Reads "question | answer" from the rest of the message. */
    const readPair = async () => {
      const result = await args.restResult('string');
      const [question, ...answer] = (result.isOk() ? result.unwrap() : '').split('|');
      const q = question?.trim();
      const a = answer.join('|').trim();
      if (!q || !a) throw userError('Write it as `question | answer`.');
      if (q.length > 250) throw userError('The question is too long (max 250 characters).');
      if (a.length > 1000) throw userError('The answer is too long (max 1000 characters).');
      return { question: q, answer: a };
    };
    const readNumber = async () => {
      const result = await args.pickResult('integer', { minimum: 1 });
      if (result.isErr()) throw userError('You must provide a valid FAQ number.');
      return result.unwrap();
    };
    const done = async (text: string) => {
      await message.delete().catch(noop);
      await message.channel.send({ embeds: [successEmbed(text)] });
    };

    if (first === 'add') {
      const { question, answer } = await readPair();
      await done(`Added FAQ **${await addFaq(guildId, question, answer)}**.`);
    } else if (first === 'edit') {
      const number = await readNumber();
      const { question, answer } = await readPair();
      if (!(await editFaq(guildId, number, { question, answer }))) throw userError(`There is no FAQ ${number}.`);
      await done(`Updated FAQ **${number}**.`);
    } else if (first === 'remove' || first === 'rm') {
      const number = await readNumber();
      if (!(await removeFaq(guildId, number))) throw userError(`There is no FAQ ${number}.`);
      await done(`Removed FAQ **${number}**. The ones after it moved up one number.`);
    } else {
      throw userError('Unknown action. Use `add`, `edit`, `remove`, a number, or nothing to list the FAQs.');
    }
  }
}
