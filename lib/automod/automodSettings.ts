import { prisma } from '../database/prisma';

export const AUTOMOD_MODULES = {
  duplicate: 'Duplicate messages',
  links: 'Links (whitelist and approval queue)',
  emoji: 'Excessive emojis',
  walltext: 'Walls of text',
  words: 'Severe and filtered words'
} as const;

export type AutomodModule = keyof typeof AUTOMOD_MODULES;

export function isModule(value: string): value is AutomodModule {
  return value in AUTOMOD_MODULES;
}

/** Remembers which modules were switched off. Everything is on by default. */
class AutomodSettings {
  private readonly disabled = new Set<string>();
  private readonly key = (guildId: string, module: string) => `${guildId}:${module}`;

  public async load(): Promise<void> {
    this.disabled.clear();
    for (const row of await prisma.automodSetting.findMany({ where: { enabled: false } })) {
      this.disabled.add(this.key(row.guildId, row.module));
    }
  }

  public isEnabled(guildId: string, module: AutomodModule): boolean {
    return !this.disabled.has(this.key(guildId, module));
  }

  public async set(guildId: string, module: AutomodModule, enabled: boolean): Promise<void> {
    await prisma.automodSetting.upsert({
      where: { guildId_module: { guildId, module } },
      create: { guildId, module, enabled },
      update: { enabled }
    });
    if (enabled) this.disabled.delete(this.key(guildId, module));
    else this.disabled.add(this.key(guildId, module));
  }
}

export const automodSettings = new AutomodSettings();
