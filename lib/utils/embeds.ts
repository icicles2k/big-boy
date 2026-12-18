import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../constants';
import { noop } from './common';

export function errorEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.error).setDescription(description);
}

export function successEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.success).setDescription(description);
}

/** Sends plain text (or an embed), then deletes it and the command message after a short delay. */
export async function sendTemporary(
  message: Message,
  content: EmbedBuilder | string,
  delayMs = 3000
): Promise<void> {
  if (!message.channel.isSendable()) return;
  const reply = await message.channel
    .send(typeof content === 'string' ? { content } : { embeds: [content] })
    .catch(() => null);

  setTimeout(() => {
    message.delete().catch(noop);
    reply?.delete().catch(noop);
  }, delayMs);
}
