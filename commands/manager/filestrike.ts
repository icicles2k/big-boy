import type { Args, Command } from '@sapphire/framework';
import { EmbedBuilder, type Message } from 'discord.js';
import { Colors } from '../../lib/constants';
import { env } from '../../lib/env';
import { userError } from '../../lib/errors/userError';
import { sendDm, sendToModLog } from '../../lib/moderation/modlog';
import { addStrike, clearStrikes, countStrikes, STRIKE_LIMIT } from '../../lib/moderation/staffStrikes';
import { assertCanModerate, getExecutor, pickMember, pickReason } from '../../lib/moderation/targets';
import { isOwner, isSenior, isStaff } from '../../lib/permissions';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';
import { noop } from '../../lib/utils/common';
import { successEmbed } from '../../lib/utils/embeds';
import { withLock } from '../../lib/utils/locks';

const STAFF_ROLE_IDS = [...new Set([...env.staffRoleIds, ...env.trialStaffRoleIds, ...env.seniorStaffRoleIds])];

export class FileStrikeCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'filestrike',
      description: `Files a strike against a staff member. At ${STRIKE_LIMIT} strikes their staff roles are removed automatically. Senior staff only.`,
      category: 'manager',
      staffOnly: true,
      aliases: ['strike'],
      usage: 'filestrike [member: User] [reason: String]',
      examples: ['filestrike 792168652563808306 Abused mute permissions']
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    const executor = await getExecutor(message);

    // Senior staff only: everyone else just sees their message disappear.
    if (!isSenior(executor)) {
      await message.delete().catch(noop);
      return;
    }

    const member = await pickMember(args, message.guild, 'strike');
    assertCanModerate(executor, member, 'strike', null);
    if (isOwner(member.id)) throw userError('You cannot strike a bot owner.');
    if (!isStaff(member)) throw userError(`**${member.user.username}** is not a staff member.`);

    const reason = await pickReason(args);

    const result = await withLock(`strike:${member.id}`, 'strike', async () => {
      await addStrike({
        guildId: message.guild.id,
        userId: member.id,
        username: member.user.username,
        issuerId: message.author.id,
        issuerName: message.author.username,
        reason
      });

      const strikes = await countStrikes(message.guild.id, member.id);
      const removed: string[] = [];
      const failed: string[] = [];

      if (strikes >= STRIKE_LIMIT) {
        for (const roleId of STAFF_ROLE_IDS) {
          const role = member.roles.cache.get(roleId);
          if (!role) continue;
          if (!role.editable) {
            failed.push(role.name);
            continue;
          }
          try {
            await member.roles.remove(role, `Reached ${STRIKE_LIMIT} staff strikes (filed by ${message.author.username})`);
            removed.push(role.name);
          } catch {
            failed.push(role.name);
          }
        }
        // Only use up the strikes once every staff role is actually gone.
        if (failed.length === 0) await clearStrikes(message.guild.id, member.id);
      }

      return { strikes, removed, failed };
    });

    const { strikes, removed, failed } = result;
    const limitReached = strikes >= STRIKE_LIMIT;

    const dm = new EmbedBuilder()
      .setColor(limitReached ? Colors.error : Colors.warn)
      .setTitle('You received a staff strike')
      .setDescription(
        limitReached
          ? `You have reached **${STRIKE_LIMIT}/${STRIKE_LIMIT}** strikes, so your staff roles have been removed.`
          : `You now have **${strikes}/${STRIKE_LIMIT}** strikes. At ${STRIKE_LIMIT} strikes your staff roles are removed.`
      )
      .addFields({ name: 'Reason', value: reason })
      .setFooter({ text: message.guild.name })
      .setTimestamp();
    const dmSent = await sendDm(member.user, dm);

    await message.delete().catch(noop);

    let confirmation = `Filed strike **${Math.min(strikes, STRIKE_LIMIT)}/${STRIKE_LIMIT}** against <@${member.id}>.`;
    if (limitReached) {
      confirmation += removed.length
        ? ` Removed staff role${removed.length === 1 ? '' : 's'}: ${removed.map((name) => `**${name}**`).join(', ')}.`
        : ' They had no staff roles left to remove.';
      if (failed.length) {
        confirmation += `\nI could not remove: ${failed.map((name) => `**${name}**`).join(', ')}. Remove ${failed.length === 1 ? 'it' : 'them'} by hand. Their strikes stay active until then.`;
      }
    }
    if (!dmSent) confirmation += '\nI could not DM them (their DMs are closed).';

    await message.channel.send({ embeds: [successEmbed(confirmation)], allowedMentions: { parse: [] } });

    await sendToModLog(
      message.guild,
      new EmbedBuilder()
        .setColor(limitReached ? Colors.error : Colors.warn)
        .setTitle(`Staff strike ${Math.min(strikes, STRIKE_LIMIT)}/${STRIKE_LIMIT}`)
        .addFields(
          { name: 'Staff member', value: `<@${member.id}> (${member.user.username}, \`${member.id}\`)`, inline: true },
          { name: 'Filed by', value: `<@${message.author.id}>`, inline: true },
          { name: 'Reason', value: reason },
          ...(limitReached
            ? [
                {
                  name: 'Staff roles removed',
                  value: removed.length ? removed.join(', ') : failed.length ? 'None (see below)' : 'None'
                }
              ]
            : []),
          ...(failed.length ? [{ name: 'Could not remove', value: failed.join(', ') }] : [])
        )
        .setTimestamp()
    );
  }
}
