import { Precondition } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { isOwner, isStaff } from '../lib/permissions';

export const STAFF_ONLY_IDENTIFIER = 'staffOnly';

export class StaffOnlyPrecondition extends Precondition {
  public override async messageRun(message: Message) {
    if (isOwner(message.author.id)) return this.ok();
    if (!message.inGuild()) return this.error({ identifier: STAFF_ONLY_IDENTIFIER });

    const member = message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
    return member && isStaff(member) ? this.ok() : this.error({ identifier: STAFF_ONLY_IDENTIFIER });
  }
}

declare module '@sapphire/framework' {
  interface Preconditions {
    StaffOnly: never;
  }
}
