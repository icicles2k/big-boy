import type { Args } from '@sapphire/framework';
import type { Guild, GuildMember, Message, User } from 'discord.js';
import { MAX_REASON_LENGTH } from '../constants';
import { userError } from '../errors/userError';

/** The member who ran the command (fetched if Discord did not include it). */
export async function getExecutor(message: Message<true>): Promise<GuildMember> {
  return message.member ?? message.guild.members.fetch(message.author.id);
}

/**
 * Reads a user (mention or ID) from the arguments. They do not need to be in the server.
 * @param verb used in the "missing" message: "You must provide a member to <verb>."
 */
export async function pickUser(args: Args, verb: string): Promise<User> {
  if (args.finished) throw userError(`You must provide a member to ${verb}.`);

  const result = await args.pickResult('user');
  if (result.isErr()) throw userError('You must provide a valid user ID or mention.');
  return result.unwrap();
}

/** Reads a user from the arguments and makes sure they are in this server. */
export async function pickMember(args: Args, guild: Guild, verb: string): Promise<GuildMember> {
  const user = await pickUser(args, verb);
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) throw userError('You must provide a valid user ID as the member is not in this server.');
  return member;
}

/** Reads the rest of the arguments as a reason. */
export async function pickReason(args: Args): Promise<string> {
  const result = await args.restResult('string');
  if (result.isErr()) throw userError('You must provide a reason.');

  const reason = result.unwrap().trim();
  if (!reason) throw userError('You must provide a reason.');
  if (reason.length > MAX_REASON_LENGTH) {
    throw userError(`Your reason is too long (${reason.length}/${MAX_REASON_LENGTH} characters).`);
  }
  return reason;
}

/** What the bot itself must be able to do to the target (null = nothing, e.g. warns). */
type Capability = 'moderatable' | 'manageable' | 'bannable' | 'kickable' | null;

/**
 * Throws a UserError when `executor` may not act on `target`.
 * `verb` is used in the message, e.g. "warn" -> "You cannot warn a bot."
 */
export function assertCanModerate(
  executor: GuildMember,
  target: GuildMember,
  verb: string,
  capability: Capability,
  options: { allowBots?: boolean } = {}
): void {
  if (target.user.bot && !options.allowBots) throw userError(`You cannot ${verb} a bot.`);
  if (target.id === executor.id) throw userError(`You cannot ${verb} yourself.`);
  if (target.id === target.guild.ownerId) throw userError(`You cannot ${verb} the server owner.`);

  if (executor.id !== executor.guild.ownerId) {
    const executorTop = executor.roles.highest.position;
    const targetTop = target.roles.highest.position;
    if (targetTop > executorTop) throw userError(`You cannot ${verb} a higher up.`);
    if (targetTop === executorTop) throw userError(`You cannot ${verb} a staff member with the same rank as you.`);
  }

  if (capability && !target[capability]) {
    throw userError(`I cannot ${verb} this member. Make sure my role is above theirs and that I have the right permissions.`);
  }
}
