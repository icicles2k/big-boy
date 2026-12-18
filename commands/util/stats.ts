import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { plural } from '../../lib/utils/common';
import { version } from '../../lib/version';

function formatUptime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return [plural(days, 'day'), plural(hours, 'hour'), plural(minutes, 'minute'), plural(seconds, 'second')].join(' ');
}

export class StatsCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'stats',
      description: "Shows the bot's statistics.",
      category: 'util',
      staffOnly: true
    });
  }

  public override async messageRun(message: Message<true>) {
    const memory = process.memoryUsage();
    const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(2);

    await message.channel.send(
      [
        '```prolog',
        `Version: ${version}`,
        `Node.js: ${process.version}`,
        `Uptime: ${formatUptime(process.uptime())}`,
        `Gateway Ping: ${message.client.ws.ping}ms`,
        `Heap Usage: ${megabytes(memory.heapUsed)} MB`,
        `RSS Usage: ${megabytes(memory.rss)} MB`,
        `Guilds: ${message.client.guilds.cache.size}`,
        '```'
      ].join('\n')
    );
  }
}
