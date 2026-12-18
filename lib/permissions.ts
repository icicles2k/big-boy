import type { GuildMember } from 'discord.js';
import { env } from './env';

function hasAnyRole(member: GuildMember, roleIds: readonly string[]): boolean {
  return roleIds.some((id) => member.roles.cache.has(id));
}

/** Bot owners (OWNER_IDS). */
export function isOwner(userId: string): boolean {
  return env.ownerIds.includes(userId);
}

/** Owners and members with a senior staff role. */
export function isSenior(member: GuildMember): boolean {
  return isOwner(member.id) || hasAnyRole(member, env.seniorStaffRoleIds);
}

/** Owners and members with a staff, senior staff or trial staff role. */
export function isStaff(member: GuildMember): boolean {
  return (
    isSenior(member) ||
    hasAnyRole(member, env.staffRoleIds) ||
    hasAnyRole(member, env.trialStaffRoleIds)
  );
}

/** Trial staff are restricted in a few places (e.g. long slowmodes). */
export function isTrial(member: GuildMember): boolean {
  return !isSenior(member) && hasAnyRole(member, env.trialStaffRoleIds);
}
