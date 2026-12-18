import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { userError } from '../../lib/errors/userError';
import { forgetLock, isLockable, lockedChannelIds, unlockChannel } from '../../lib/moderation/channelLocks';
import { sendToModLog } from '../../lib/moderation/modlog';
import { getExecutor } from '../../lib/moderation/targets';
import { isSenior } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { withLock } from '../../lib/utils/locks';

export class UnlockCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'unlock',
      description: 'Lets members send messages again in a channel I locked (this one by default). Use --server to unlock everything (senior staff only).',
      category: 'lockdowns',
      staffOnly: true,
      flags: ['server'],
      usage: 'unlock [channel: Channel] [--server]',
      examples: ['unlock', 'unlock #general', 'unlock --server']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);
    const { guild } = message;
    const wholeServer = args.getFlags('server');

    const notice = new EmbedBuilder().setColor(Colors.success).setTitle('Unlocked').setDescription('This channel has been unlocked.');

    if (!wholeServer) {
      let target = message.channel;
      const picked = await args.pickResult('guildTextChannel');
      if (picked.isOk()) target = picked.unwrap();
      if (!isLockable(target)) throw userError('That channel cannot be unlocked.');

      const result = await withLock(`lock:${target.id}`, 'unlock', () => unlockChannel(guild, target as never, `Unlocked by ${message.author.username}`));
      if (result === 'not-locked') throw userError('That channel was not locked by me.');
      if (result === 'failed') throw userError('Discord refused to unlock that channel. Check my permissions.');

      await target.send({ embeds: [notice] }).catch(noop);
      if (target.id !== message.channel.id) {
        await message.channel.send({ embeds: [successEmbed(`Unlocked <#${target.id}>.`)] }).catch(noop);
      }
      await message.delete().catch(noop);

      await sendToModLog(
        guild,
        new EmbedBuilder()
          .setColor(Colors.success)
          .setTitle('Channel unlocked')
          .addFields(
            { name: 'Channel', value: `<#${target.id}>`, inline: true },
            { name: 'Unlocked by', value: `<@${message.author.id}>`, inline: true }
          )
          .setTimestamp()
      );
      return;
    }

    if (!isSenior(executor)) throw userError('Only senior staff can unlock the entire server.');

    const summary = await withLock(`lockdown:${guild.id}`, 'lockdown', async () => {
      const ids = await lockedChannelIds(guild.id);
      const counts = { unlocked: 0, failed: 0 };

      for (const id of ids) {
        const channel = await guild.channels.fetch(id).catch(() => null);
        if (!isLockable(channel)) {
          // The channel was deleted, so there is nothing left to unlock.
          await forgetLock(id);
          continue;
        }
        const result = await unlockChannel(guild, channel, `Unlocked by ${message.author.username}`);
        if (result === 'unlocked') {
          counts.unlocked++;
          await channel.send({ embeds: [notice] }).catch(noop);
        } else if (result === 'failed') counts.failed++;
      }
      return counts;
    });

    if (summary.unlocked === 0 && summary.failed === 0) throw userError('There are no locked channels.');

    await message.channel
      .send({
        embeds: [
          successEmbed(
            `Unlocked **${summary.unlocked}** channel${summary.unlocked === 1 ? '' : 's'}` +
              (summary.failed ? `, and could not unlock **${summary.failed}** (check my permissions there).` : '.')
          )
        ]
      })
      .catch(noop);

    await sendToModLog(
      guild,
      new EmbedBuilder()
        .setColor(Colors.success)
        .setTitle('Server unlocked')
        .addFields(
          { name: 'Unlocked by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Channels unlocked', value: String(summary.unlocked), inline: true }
        )
        .setTimestamp()
    );
  }
}
