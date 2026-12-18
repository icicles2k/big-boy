import { container } from '@sapphire/framework';
import { randomUUID } from 'node:crypto';
import { EmbedBuilder, type Message } from 'discord.js';
import { prisma } from '../database/prisma';
import { env } from '../env';
import { Colors } from '../constants';
import { truncate } from '../utils/common';
import { logger } from '../logging/logger';

export interface ErrorContext {
  /** Name of the command that failed. */
  command?: string;
  /** Name of the background task or listener that failed. */
  source?: string;
  message?: Message;
  guildId?: string;
  userId?: string;
  channelId?: string;
}

/**
 * Central place where unexpected errors end up. It:
 *  1. generates a UUID,
 *  2. writes the full error + context to the log (console and file),
 *  3. stores it in the database (look it up with `>error <uuid>`),
 *  4. posts a summary to the error log channel (if configured),
 * and returns the UUID so it can be shown to the user.
 */
export async function reportError(error: unknown, context: ErrorContext = {}): Promise<string> {
  const id = randomUUID();
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error));

  const where = context.command ? `command "${context.command}"` : context.source ? `"${context.source}"` : 'unknown source';
  const guildId = context.guildId ?? context.message?.guildId ?? undefined;
  const userId = context.userId ?? context.message?.author.id;
  const channelId = context.channelId ?? context.message?.channelId;

  logger.error(`[${id}] Unexpected error in ${where} (guild=${guildId ?? '-'} user=${userId ?? '-'})`, err);

  try {
    await prisma.errorReport.create({
      data: {
        id,
        command: context.command ?? (context.source ? `source:${context.source}` : null),
        userId,
        guildId,
        channelId,
        name: err.name,
        message: truncate(err.message, 2000),
        stack: err.stack ? truncate(err.stack, 8000) : null
      }
    });
  } catch (dbError) {
    logger.warn(`[${id}] Could not store the error report in the database:`, dbError);
  }

  if (env.errorLogChannelId) {
    try {
      const channel = await container.client.channels.fetch(env.errorLogChannelId);
      if (channel?.isSendable()) {
        const embed = new EmbedBuilder()
          .setColor(Colors.error)
          .setTitle(`Unexpected error in ${where}`)
          .addFields(
            { name: 'Error ID', value: `\`${id}\`` },
            { name: 'Error', value: `\`\`\`${truncate(`${err.name}: ${err.message}`, 900)}\`\`\`` },
            { name: 'User', value: userId ? `<@${userId}> (${userId})` : 'n/a', inline: true },
            { name: 'Channel', value: channelId ? `<#${channelId}>` : 'n/a', inline: true }
          )
          .setTimestamp();
        await channel.send({ embeds: [embed] });
      }
    } catch (channelError) {
      logger.warn(`[${id}] Could not post the error to the error log channel:`, channelError);
    }
  }

  return id;
}
