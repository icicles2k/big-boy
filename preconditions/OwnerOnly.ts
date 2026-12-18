import { Precondition } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { isOwner } from '../lib/permissions';

export const OWNER_ONLY_IDENTIFIER = 'ownerOnly';

export class OwnerOnlyPrecondition extends Precondition {
  public override messageRun(message: Message) {
    return isOwner(message.author.id) ? this.ok() : this.error({ identifier: OWNER_ONLY_IDENTIFIER });
  }
}

declare module '@sapphire/framework' {
  interface Preconditions {
    OwnerOnly: never;
  }
}
