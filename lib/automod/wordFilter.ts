import type { AutomodWord, WordSeverity } from '@prisma/client';
import { filteredWords, severeWords } from '../../config/wordlists';
import { prisma } from '../database/prisma';
import { logger } from '../logging/logger';
import { createWordMatcher, normalize } from './matcher';

type Matcher = (text: string) => string | null;
const NONE: Matcher = () => null;

/** Words are stored the same way text is normalised before matching. */
export function normalizeWord(input: string): string {
  return normalize(input).replace(/\s+/g, ' ').trim();
}

/** Returns an error message, or null when the word is acceptable. */
export function validateWord(word: string): string | null {
  if (word.length < 2 || word.length > 40) return 'A word must be between 2 and 40 characters long.';
  if (!/^[a-z0-9 ]+$/.test(word)) return 'Words may only contain letters, numbers and spaces.';
  return null;
}

/**
 * The automod word lists. They live in the database (so owners can change them
 * with commands) and are cached in memory for fast matching.
 */
class WordFilter {
  private severe: Matcher = NONE;
  private filtered: Matcher = NONE;

  /** Loads the lists. The very first time (empty table) the defaults from config/wordlists.ts are stored. */
  public async load(): Promise<void> {
    if ((await prisma.automodWord.count()) === 0) {
      await prisma.automodWord.createMany({
        data: [
          ...severeWords.map((word) => ({ word: normalizeWord(word), severity: 'SEVERE' as const, addedBy: 'default' })),
          ...filteredWords.map((word) => ({ word: normalizeWord(word), severity: 'FILTERED' as const, addedBy: 'default' }))
        ],
        skipDuplicates: true
      });
      logger.info('Stored the default automod word lists in the database.');
    }
    await this.reload();
  }

  public async reload(): Promise<void> {
    const words = await prisma.automodWord.findMany();
    this.severe = createWordMatcher(words.filter((entry) => entry.severity === 'SEVERE').map((entry) => entry.word));
    this.filtered = createWordMatcher(words.filter((entry) => entry.severity === 'FILTERED').map((entry) => entry.word));
  }

  public matchSevere(text: string): string | null {
    return this.severe(text);
  }

  public matchFiltered(text: string): string | null {
    return this.filtered(text);
  }

  public list(): Promise<AutomodWord[]> {
    return prisma.automodWord.findMany({ orderBy: { word: 'asc' } });
  }

  public async has(word: string): Promise<boolean> {
    return (await prisma.automodWord.count({ where: { word } })) > 0;
  }

  public async add(
    word: string,
    severity: WordSeverity,
    addedBy: string
  ): Promise<{ status: 'added' } | { status: 'exists'; severity: WordSeverity }> {
    const existing = await prisma.automodWord.findUnique({ where: { word } });
    if (existing) return { status: 'exists', severity: existing.severity };

    await prisma.automodWord.create({ data: { word, severity, addedBy } });
    await this.reload();
    return { status: 'added' };
  }

  /** @returns true when the word was on the list. */
  public async remove(word: string): Promise<boolean> {
    const result = await prisma.automodWord.deleteMany({ where: { word } });
    if (result.count > 0) await this.reload();
    return result.count > 0;
  }
}

export const wordFilter = new WordFilter();
