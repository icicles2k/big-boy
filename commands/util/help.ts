import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { env } from '../../lib/env';
import { userError } from '../../lib/errors/userError';
import { LifeguardCommand, type CommandCategory } from '../../lib/structures/LifeguardCommand';

const CATEGORY_NAMES: Record<CommandCategory, string> = {
  util: 'Util',
  manager: 'Manager',
  moderation: 'Moderation',
  alts: 'Alts',
  lockdowns: 'Lockdowns',
  afk: 'Afk',
  fun: 'Fun'
};

export class HelpCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'help',
      description: 'Displays all commands or information on a specific command.',
      category: 'util',
      staffOnly: true,
      usage: 'help [command: String]',
      examples: ['help', 'help warn']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const commands = [...this.container.stores.get('commands').values()].filter(
      (command): command is LifeguardCommand => command instanceof LifeguardCommand
    );

    if (args.finished) {
      const embed = new EmbedBuilder()
        .setColor(Colors.info)
        .setAuthor({ name: `Help | ${message.client.user.username}`, iconURL: message.client.user.displayAvatarURL() })
        .setFooter({ text: `Run ${env.prefix}help <command> for more information on a specific command.` });

      for (const category of Object.keys(CATEGORY_NAMES) as CommandCategory[]) {
        const names = commands
          .filter((command) => command.helpCategory === category)
          .map((command) => `**\`${command.name}\`**`)
          .sort();
        if (names.length > 0) embed.addFields({ name: CATEGORY_NAMES[category], value: names.join(' ') });
      }

      await message.channel.send({ embeds: [embed] });
      return;
    }

    const name = (await args.pick('string')).toLowerCase();
    const command = commands.find((candidate) => candidate.name === name || candidate.aliases.includes(name));
    if (!command) throw userError('This command does not exist.');

    const embed = new EmbedBuilder()
      .setColor(Colors.info)
      .setTitle(`\`${command.name.charAt(0).toUpperCase()}${command.name.slice(1)}\``)
      .setDescription(command.description);

    if (command.usage) embed.addFields({ name: 'Usage', value: `\`${env.prefix}${command.usage}\`` });
    if (command.examples.length > 0) {
      embed.addFields({ name: 'Example(s)', value: command.examples.map((example) => `${env.prefix}${example}`).join('\n') });
    }
    if (command.aliases.length > 0) embed.addFields({ name: 'Aliases', value: command.aliases.join(', ') });

    const flags = command.options.flags;
    if (Array.isArray(flags) && flags.length > 0) {
      embed.addFields({ name: 'Flags', value: flags.map((flag) => `--${flag}`).join(', ') });
    }
    if (command.cooldownSeconds) {
      embed.addFields({ name: 'Cooldown', value: `${command.cooldownSeconds} seconds` });
    }

    await message.channel.send({ embeds: [embed] });
  }
}
