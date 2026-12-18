import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { logger } from '../../lib/logging/logger';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class RebootCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'reboot',
      description: 'Reboots the bot. It goes offline for a few seconds and comes back on its own when running in Docker.',
      category: 'util',
      staffOnly: true,
      aliases: ['restart'],
      usage: 'reboot',
      examples: ['reboot']
    });
  }

  public override async messageRun(message: Message<true>) {
    logger.info(`Reboot requested by ${message.author.username} (${message.author.id}).`);
    await message.channel.send('Rebooting...');

    // Triggers the graceful shutdown in index.ts. Docker's "restart: unless-stopped"
    // then starts the bot again automatically.
    setTimeout(() => process.kill(process.pid, 'SIGTERM'), 500);
  }
}
