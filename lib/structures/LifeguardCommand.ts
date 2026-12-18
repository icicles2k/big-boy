import { Command, CommandOptionsRunTypeEnum, type PreconditionEntryResolvable } from '@sapphire/framework';

export type CommandCategory = 'util' | 'manager' | 'moderation' | 'alts' | 'lockdowns' | 'afk' | 'fun';

export interface LifeguardCommandOptions extends Command.Options {
  category: CommandCategory;
  /** Usage without the prefix, e.g. "warn [user] <reason>". */
  usage?: string;
  /** Examples without the prefix, e.g. "warn 123456789012345678 spamming". */
  examples?: string[];
  /** Only staff may run it. Other people's message is silently deleted. */
  staffOnly?: boolean;
  /** Only the bot owners may run it. */
  ownerOnly?: boolean;
  /** Per-user cooldown in seconds, stored in SQLite. */
  cooldownSeconds?: number;
}

/**
 * Base class for every Lifeguard command. It turns the friendly options above
 * into Sapphire preconditions and keeps the extra info used by the help command.
 */
export abstract class LifeguardCommand extends Command {
  public readonly helpCategory: CommandCategory;
  public readonly usage?: string;
  public readonly examples: string[];
  public readonly staffOnly: boolean;
  public readonly ownerOnly: boolean;
  public readonly cooldownSeconds?: number;

  protected constructor(context: Command.LoaderContext, options: LifeguardCommandOptions) {
    const preconditions: PreconditionEntryResolvable[] = [...(options.preconditions ?? [])];

    // Order matters: permission checks first so non-staff never use up a cooldown.
    if (options.ownerOnly) preconditions.push('OwnerOnly');
    else if (options.staffOnly) preconditions.push('StaffOnly');
    if (options.cooldownSeconds) {
      preconditions.push({ name: 'SqliteCooldown', context: { seconds: options.cooldownSeconds } });
    }

    super(context, { runIn: CommandOptionsRunTypeEnum.GuildAny, ...options, preconditions });

    this.helpCategory = options.category;
    this.usage = options.usage;
    this.examples = options.examples ?? [];
    this.staffOnly = Boolean(options.staffOnly || options.ownerOnly);
    this.ownerOnly = Boolean(options.ownerOnly);
    this.cooldownSeconds = options.cooldownSeconds;
  }
}
