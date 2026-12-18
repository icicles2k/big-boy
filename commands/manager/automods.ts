import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { AUTOMOD_MODULES, automodSettings, isModule, type AutomodModule } from '../../lib/automod/automodSettings';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { seniorOnly } from '../../lib/moderation/guards';
import { sendToModLog } from '../../lib/moderation/modlog';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';

export class AutomodsCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'automods',
      description: 'Shows which automod modules are on, or switches one on or off. Senior staff only to change them.',
      category: 'manager',
      staffOnly: true,
      aliases: ['automod'],
      usage: 'automods  |  automods [module: String] [on|off]',
      examples: ['automods', 'automods links off', 'automods words on']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const guildId = message.guild.id;

    if (args.finished) {
      const lines = (Object.keys(AUTOMOD_MODULES) as AutomodModule[]).map(
        (module) => `${automodSettings.isEnabled(guildId, module) ? '🟢' : '🔴'} **${module}**: ${AUTOMOD_MODULES[module]}`
      );
      await message.channel.send({
        embeds: [new EmbedBuilder().setColor(Colors.info).setTitle('Automod modules').setDescription(lines.join('\n'))]
      });
      return;
    }

    const executor = await seniorOnly(message);
    if (!executor) return;

    const module = (await args.pick('string')).toLowerCase();
    if (!isModule(module)) throw userError(`Unknown module. Choose from: ${Object.keys(AUTOMOD_MODULES).map((m) => `\`${m}\``).join(', ')}.`);

    const state = (await args.pickResult('string')).unwrapOr('').toLowerCase();
    if (!['on', 'off', 'enable', 'disable'].includes(state)) throw userError('Say `on` or `off`.');
    const enabled = state === 'on' || state === 'enable';

    await automodSettings.set(guildId, module, enabled);
    await message.delete().catch(noop);
    await message.channel.send({ embeds: [successEmbed(`Automod module **${module}** is now **${enabled ? 'on' : 'off'}**.`)] });

    await sendToModLog(
      message.guild,
      new EmbedBuilder()
        .setColor(enabled ? Colors.success : Colors.warn)
        .setTitle(`Automod module ${enabled ? 'enabled' : 'disabled'}`)
        .addFields(
          { name: 'Module', value: module, inline: true },
          { name: 'Changed by', value: `<@${message.author.id}>`, inline: true }
        )
        .setTimestamp()
    );
  }
}
