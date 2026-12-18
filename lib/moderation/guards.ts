import type { GuildMember, Message } from 'discord.js';
import { isSenior } from '../permissions';
import { noop } from '../utils/common';
import { getExecutor } from './targets';

/**
 * For senior-staff-only commands. Everyone else just sees their message disappear
 * (the command is hidden from them). Returns the executor, or null when they were refused.
 */
export async function seniorOnly(message: Message<true>): Promise<GuildMember | null> {
  const executor = await getExecutor(message);
  if (isSenior(executor)) return executor;
  await message.delete().catch(noop);
  return null;
}
