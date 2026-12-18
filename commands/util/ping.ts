import type { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class PingCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'ping',
      description: 'Gets the API latency and websocket heartbeat.',
      category: 'util',
      staffOnly: true
    });
  }

  public override async messageRun(message: Message<true>) {
    const start = performance.now();
    const reply = await message.channel.send('Pinging...');
    const roundtrip = Math.round(performance.now() - start);
    const heartbeat = Math.round(message.client.ws.ping);

    await reply.edit(`Pong! (Roundtrip took: ${roundtrip}ms. Heartbeat: ${heartbeat}ms.)`);
  }
}
