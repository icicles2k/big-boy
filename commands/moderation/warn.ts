import type { Args, Command, MessageCommand } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { actorFromUser, warnMember } from '../../lib/moderation/actions';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { withLock } from '../../lib/utils/locks';

interface Shortcut {
  reason: string;
  aliases?: string[];
  expiresInDays?: number;
}

/** Commands that warn with a ready-made reason, e.g. ">bypass @user". */
const SHORTCUTS: Record<string, Shortcut> = {
  beg: { reason: 'Constantly begging for Nitro or other items.' },
  bypass: {
    reason:
      'Spelling words differently and/or editing punctuation to bypass the filter or sending a message with bypass via media attachments.'
  },
  chain: { reason: 'Chaining lyrics, words or phrases.' },
  dm: { reason: 'Unsolicited advertising in DMs.', aliases: ['ad'] },
  giveaway: { reason: '[GW] Trolling giveaway hosts.', aliases: ['gw'], expiresInDays: 180 },
  lang: { reason: 'Speaking in a foreign language.' },
  inappropriate: {
    reason:
      'Sending or implying a topic that is not suitable for younger users and/or is against the rules by messages, emojis images or other means.',
    aliases: ['inap']
  }
};

function findShortcut(commandName: string): Shortcut | undefined {
  return Object.entries(SHORTCUTS).find(
    ([name, shortcut]) => name === commandName || shortcut.aliases?.includes(commandName)
  )?.[1];
}

export class WarnCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'warn',
      description:
        'Issues a warning. Shortcuts with a ready-made reason: beg, bypass, chain, dm, giveaway, lang, inappropriate.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['w', ...Object.keys(SHORTCUTS), ...Object.values(SHORTCUTS).flatMap((shortcut) => shortcut.aliases ?? [])],
      usage: 'warn [user: User] <...reason: String>',
      examples: ['warn 792168652563808306 spamming', 'bypass 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args, context: MessageCommand.RunContext) {
    const executor = await getExecutor(message);
    const shortcut = findShortcut(context.commandName.toLowerCase());

    const member = await pickMember(args, message.guild, 'warn');
    assertCanModerate(executor, member, 'warn', null);
    const reason = shortcut ? shortcut.reason : await pickReason(args);

    await withLock(`warn:${member.id}`, 'warn', async () => {
      const infraction = await warnMember({
        guild: message.guild,
        member,
        actor: actorFromUser(message.author),
        reason,
        expiresInDays: shortcut?.expiresInDays ?? 30
      });

      await message.delete().catch(noop);
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.warn)
            .setDescription(`<@${member.id}> has been **warned** | \`${infraction.id}\``)
        ]
      });
    });
  }
}
