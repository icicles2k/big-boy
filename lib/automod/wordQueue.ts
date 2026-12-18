import type { PendingWord, WordSeverity } from '@prisma/client';
import { prisma } from '../database/prisma';
import { randomCode } from '../utils/common';
import { wordFilter } from './wordFilter';

/** Words suggested by regular staff that a senior staff member still has to approve. */
export async function suggestWord(input: {
  guildId: string;
  word: string;
  severity: WordSeverity;
  suggestedBy: string;
  suggestedByName: string;
}): Promise<{ status: 'queued'; entry: PendingWord } | { status: 'duplicate' }> {
  const existing = await prisma.pendingWord.findFirst({ where: { guildId: input.guildId, word: input.word } });
  if (existing) return { status: 'duplicate' };

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const entry = await prisma.pendingWord.create({ data: { id: randomCode(8), ...input } });
      return { status: 'queued', entry };
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002' || attempt === 4) throw error;
    }
  }
  throw new Error('Could not generate a unique word ID.');
}

export function pendingWords(guildId: string): Promise<PendingWord[]> {
  return prisma.pendingWord.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });
}

export function findPendingWord(guildId: string, id: string): Promise<PendingWord | null> {
  return prisma.pendingWord.findFirst({ where: { guildId, id: id.trim().toUpperCase() } });
}

/** Adds the word to the filter and removes it from the queue. */
export async function approveWord(entry: PendingWord, approvedBy: string): Promise<'added' | 'exists'> {
  const result = await wordFilter.add(entry.word, entry.severity, approvedBy);
  await prisma.pendingWord.deleteMany({ where: { id: entry.id } });
  return result.status === 'added' ? 'added' : 'exists';
}

export async function denyWord(entry: PendingWord): Promise<void> {
  await prisma.pendingWord.deleteMany({ where: { id: entry.id } });
}

export async function approveAllWords(guildId: string, approvedBy: string): Promise<number> {
  let added = 0;
  for (const entry of await pendingWords(guildId)) {
    if ((await approveWord(entry, approvedBy)) === 'added') added++;
  }
  return added;
}

export async function denyAllWords(guildId: string): Promise<number> {
  return (await prisma.pendingWord.deleteMany({ where: { guildId } })).count;
}
