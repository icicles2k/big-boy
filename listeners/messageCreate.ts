import { Events, Listener } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { clearAfk, getAfk } from '../lib/afk';
import { automod } from '../lib/automod/automod';
import { noop } from '../lib/utils/common';

/** Ignore the author's own messages for a moment so the afk command does not cancel itself. */
const AFK_GRACE_MS = 3000;

/** Every message goes through automod (staff and bots are skipped inside), then the AFK checks. */
export class MessageCreateListener extends Listener<typeof Events.MessageCreate> {
  public constructor(context: Listener.LoaderContext) {
    super(context, { event: Events.MessageCreate });
  }

  public override async run(message: Message) {
    await automod.handle(message);
    if (message.author.bot || !message.inGuild()) return;

    const guildId = message.guild.id;

    // The author is back.
    const own = getAfk(guildId, message.author.id);
    if (own && Date.now() - own.since.getTime() > AFK_GRACE_MS) {
      await clearAfk(guildId, message.author.id);
      const reply = await message
        .reply({ content: 'Welcome back, I removed your AFK.', allowedMentions: { parse: [], repliedUser: false } })
        .catch(() => null);
      if (reply) setTimeout(() => reply.delete().catch(noop), 8000);
    }

    // Someone mentioned an AFK member.
    const lines: string[] = [];
    for (const user of message.mentions.users.values()) {
      if (user.id === message.author.id || user.bot) continue;
      const status = getAfk(guildId, user.id);
      if (!status) continue;
      const since = Math.floor(status.since.getTime() / 1000);
      lines.push(`**${user.username}** is AFK: ${status.reason} (<t:${since}:R>)`);
    }
    if (lines.length > 0) {
      await message
        .reply({ content: lines.slice(0, 5).join('\n'), allowedMentions: { parse: [], repliedUser: false } })
        .catch(noop);
    }
  }
}
