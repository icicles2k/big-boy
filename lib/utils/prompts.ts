import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  type EmbedBuilder,
  type Message
} from 'discord.js';
import { noop } from './common';

/**
 * Shows an embed with Confirm / Cancel buttons and waits for the command author.
 * Resolves true only when the author clicks Confirm in time.
 */
export async function confirmPrompt(message: Message<true>, embed: EmbedBuilder, timeoutMs = 30_000): Promise<boolean> {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('confirm').setLabel('Confirm').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary)
  );

  const prompt = await message.channel.send({ embeds: [embed], components: [row] });

  try {
    const click = await prompt.awaitMessageComponent({
      componentType: ComponentType.Button,
      time: timeoutMs,
      filter: (interaction) => {
        if (interaction.user.id === message.author.id) return true;
        interaction.reply({ content: 'This is not your prompt.', ephemeral: true }).catch(noop);
        return false;
      }
    });

    await click.deferUpdate();
    await prompt.delete().catch(noop);
    return click.customId === 'confirm';
  } catch {
    // Timed out.
    await prompt.delete().catch(noop);
    return false;
  }
}
