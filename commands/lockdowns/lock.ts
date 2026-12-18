import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors, MAX_REASON_LENGTH } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { isLockable, lockChannel } from '../../lib/moderation/channelLocks';
import { sendToModLog } from '../../lib/moderation/modlog';
import { getExecutor } from '../../lib/moderation/targets';
import { isSenior } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { withLock } from '../../lib/utils/locks';
import { confirmPrompt } from '../../lib/utils/prompts';

export class LockCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'lock',
      description: 'Stops members from sending messages in a channel (this one by default). Use --server to lock the whole server (senior staff only).',
      category: 'lockdowns',
      staffOnly: true,
      flags: ['server'],
      usage: 'lock [channel: Channel] [reason: String] [--server]',
      examples: ['lock', 'lock #general Raid in progress', 'lock --server Raid in progress']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const { guild } = message;
    const wholeServer = args.getFlags('server');

    let target = message.channel;
    if (!wholeServer) {
      const picked = await args.pickResult('guildTextChannel');
      if (picked.isOk()) target = picked.unwrap();
    }

    const reasonResult = await args.restResult('string');
    const reason = reasonResult.isOk() ? reasonResult.unwrap().trim() : '';
    if (reason.length > MAX_REASON_LENGTH) throw userError(`Your reason is too long (${reason.length}/${MAX_REASON_LENGTH} characters).`);
    const auditReason = `Locked by ${message.author.username}${reason ? `: ${reason}` : ''}`.slice(0, 500);

    const notice = new EmbedBuilder()
      .setColor(Colors.error)
      .setTitle('Locked')
      .setDescription(reason ? `This channel has been locked by staff.\n**Reason:** ${reason}` : 'This channel has been locked by staff.');

    if (!wholeServer) {
      if (!isLockable(target)) throw userError('That channel cannot be locked.');

      const result = await withLock(`lock:${target.id}`, 'lock', () => lockChannel(guild, target as never, message.author.id, auditReason));
      if (result === 'already') throw userError('That channel is already locked, or members cannot send messages there anyway.');
      if (result === 'unavailable') throw userError('I cannot lock that channel. Make sure I have the Manage Channels permission there.');
      if (result === 'failed') throw userError('Discord refused to lock that channel. Check my permissions.');

      await target.send({ embeds: [notice] }).catch(noop);
      if (target.id !== message.channel.id) {
        await message.channel.send({ embeds: [successEmbed(`Locked <#${target.id}>.`)] }).catch(noop);
      }
      await message.delete().catch(noop);

      await sendToModLog(
        guild,
        new EmbedBuilder()
          .setColor(Colors.error)
          .setTitle('Channel locked')
          .addFields(
            { name: 'Channel', value: `<#${target.id}>`, inline: true },
            { name: 'Locked by', value: `<@${message.author.id}>`, inline: true },
            { name: 'Reason', value: reason || 'No reason given' }
          )
          .setTimestamp()
      );
      return;
    }

    if (!isSenior(executor)) throw userError('Only senior staff can lock the entire server.');

    const confirmed = await confirmPrompt(
      message,
      new EmbedBuilder()
        .setColor(Colors.warn)
        .setTitle('Lock the entire server?')
        .setDescription('Members will not be able to send messages in any text channel until you run `unlock --server`.')
    );
    if (!confirmed) {
      await message.channel.send('Cancelled.').catch(noop);
      return;
    }

    const summary = await withLock(`lockdown:${guild.id}`, 'lockdown', async () => {
      const channels = (await guild.channels.fetch()).filter(isLockable);
      const counts = { locked: 0, skipped: 0, failed: 0 };

      for (const channel of channels.values()) {
        const result = await lockChannel(guild, channel, message.author.id, auditReason);
        if (result === 'locked') {
          counts.locked++;
          await channel.send({ embeds: [notice] }).catch(noop);
        } else if (result === 'already') counts.skipped++;
        else counts.failed++;
      }
      return counts;
    });

    await message.channel
      .send({
        embeds: [
          successEmbed(
            `Server locked. Locked **${summary.locked}** channel${summary.locked === 1 ? '' : 's'}, skipped **${summary.skipped}** (already locked or read-only)` +
              (summary.failed ? `, and could not lock **${summary.failed}** (check my permissions there).` : '.')
          )
        ]
      })
      .catch(noop);

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.error)
        .setTitle('Server locked')
        .addFields(
          { name: 'Locked by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Channels locked', value: String(summary.locked), inline: true },
          { name: 'Reason', value: reason || 'No reason given' }
        )
        .setTimestamp()
    );
  }
}
