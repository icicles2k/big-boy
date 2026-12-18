import { LogLevel, SapphireClient } from '@sapphire/framework';
import { GatewayIntentBits, Partials } from 'discord.js';
import { cooldowns } from './lib/database/cooldowns';
import { prisma } from './lib/database/prisma';
import { env } from './lib/env';
import { reportError } from './lib/errors/reporter';
import { logger } from './lib/logging/logger';

const client = new SapphireClient({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel],
  defaultPrefix: env.prefix,
  caseInsensitiveCommands: true,
  caseInsensitivePrefixes: true,
  loadMessageCommandListeners: true,
  // We ship our own error listeners (see src/listeners).
  loadDefaultErrorListeners: false,
  allowedMentions: { parse: ['users'], repliedUser: false },
  logger: { instance: logger, level: LogLevel.Info }
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, shutting down...`);

  try {
    await client.destroy();
    await prisma.$disconnect();
    cooldowns.close();
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  void reportError(reason, { source: 'unhandledRejection' });
});

process.on('uncaughtException', (error) => {
  logger.fatal('Uncaught exception, shutting down:', error);
  process.exit(1);
});

client.on('error', (error) => void reportError(error, { source: 'discord.js client' }));

async function main(): Promise<void> {
  await prisma.$connect();
  logger.info('Connected to PostgreSQL.');
  await client.login(env.token);
}

main().catch((error) => {
  logger.fatal('FS Utilities could not start:', error);
  process.exit(1);
});
