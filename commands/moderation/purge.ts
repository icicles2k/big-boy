import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, PermissionFlagsBits, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { sendToModLog } from '../../lib/moderation/modlog';
import { getExecutor } from '../../lib/moderation/targets';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { DAY, noop } from '../../lib/utils/common';
import { sendTemporary } from '../../lib/utils/embeds';

const MAX_AMOUNT = 100;
/** Discord cannot bulk delete messages older than 14 days. */
const BULK_DELETE_LIMIT_MS = 14 * DAY;

export class PurgeCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'purge',
      description:
        'Deletes recent messages (1-100) in this channel or another one. Optionally only from one user (looks at the latest 100 messages). Pinned messages and messages older than 14 days are skipped.',
      category: 'moderation',
      staffOnly: true,
      aliases: ['clear', 'prune'],
      usage: 'purge [amount: Number] [channel: Channel] [user: User]',
      examples: ['purge 20', 'purge 50 #general', 'purge 30 #general 792168652563808306', 'purge 15 792168652563808306']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const { guild } = message;

    if (args.finished) throw userError(`You must provide how many messages to delete (1-${MAX_AMOUNT}).`);
    const amountResult = await args.pickResult('integer', { minimum: 1, maximum: MAX_AMOUNT });
    if (amountResult.isErr()) throw userError(`The amount must be a whole number from 1 to ${MAX_AMOUNT}.`);
    const amount = amountResult.unwrap();

    // Optional channel, then optional user filter (in this order).
    let channel = message.channel;
    if (!args.finished) {
      const channelResult = await args.pickResult('channel');
      if (channelResult.isOk()) {
        const picked = channelResult.unwrap();
        if (picked.isDMBased() || !picked.isTextBased() || picked.guildId !== guild.id) {
          throw userError('That is not a text channel in this server.');
        }
        channel = picked;
      }
    }

    let filterUserId: string | null = null;
    if (!args.finished) {
      const userResult = await args.pickResult('user');
      if (userResult.isErr()) throw userError('You must provide a valid user ID or mention to filter by.');
      filterUserId = userResult.unwrap().id;
    }

    const targetChannel = channel;
    if (!('bulkDelete' in targetChannel)) throw userError('I cannot delete messages in that channel.');

    // The staff member must be able to see the channel, and the bot must be able to clean it.
    if (!targetChannel.permissionsFor(executor)?.has(PermissionFlagsBits.ViewChannel)) {
      throw userError('You cannot view that channel.');
    }
    const me = guild.members.me ?? (await guild.members.fetchMe());
    const botPermissions = targetChannel.permissionsFor(me);
    if (
      !botPermissions?.has([
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages
      ])
    ) {
      throw userError('I need the View Channel, Read Message History and Manage Messages permissions in that channel.');
    }

    // Remove the command message first so it is not counted.
    await message.delete().catch(noop);

    const cutoff = Date.now() - BULK_DELETE_LIMIT_MS + 60_000;
    const recent = await targetChannel.messages.fetch({ limit: MAX_AMOUNT });
    const toDelete = recent
      .filter((candidate) => !candidate.pinned && candidate.createdTimestamp > cutoff)
      .filter((candidate) => (filterUserId ? candidate.author.id === filterUserId : true))
      .first(amount);

    if (toDelete.length === 0) {
      throw userError('There were no messages I could delete (messages older than 14 days and pinned messages are skipped).');
    }

    const deleted = await targetChannel.bulkDelete(toDelete, true);
    const count = deleted.size;

    await sendTemporary(
      message,
      `Deleted **${count}** message${count === 1 ? '' : 's'} in <#${targetChannel.id}>.`,
      3000
    );

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Messages purged')
        .addFields(
          { name: 'Channel', value: `<#${targetChannel.id}>`, inline: true },
          { name: 'Deleted', value: String(count), inline: true },
          { name: 'Purged by', value: `<@${message.author.id}>`, inline: true },
          ...(filterUserId ? [{ name: 'Only messages from', value: `<@${filterUserId}>` }] : [])
        )
        .setTimestamp()
    );
  }
}
