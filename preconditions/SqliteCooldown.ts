import { Precondition, type Command, type PreconditionContext } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { cooldowns } from '../lib/database/cooldowns';

export const COOLDOWN_IDENTIFIER = 'sqliteCooldown';

export interface CooldownErrorContext {
  remainingMs: number;
}

/** Per-user command cooldown backed by the SQLite file (survives restarts). */
export class SqliteCooldownPrecondition extends Precondition {
  public override messageRun(message: Message, command: Command, context: PreconditionContext) {
    const seconds = Number(context.seconds);
    if (!Number.isFinite(seconds) || seconds <= 0) return this.ok();

    const remainingMs = cooldowns.consume(command.name, message.author.id, seconds);
    if (remainingMs === 0) return this.ok();

    return this.error({ identifier: COOLDOWN_IDENTIFIER, context: { remainingMs } satisfies CooldownErrorContext });
  }
}

declare module '@sapphire/framework' {
  interface Preconditions {
    SqliteCooldown: { seconds: number };
  }
}
