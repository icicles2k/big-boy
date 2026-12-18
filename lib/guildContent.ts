import { rules as defaultRules } from '../config/rules';
import { prisma } from './database/prisma';

/** Server rules, stored without their number ("1. ") so they can be reordered. */
export interface NumberedText {
  number: number;
  text: string;
}

const stripNumber = (text: string) => text.replace(/^\s*\d+\.\s*/, '');

/** Returns the guild's rules. The very first time, the defaults from config/rules.ts are stored. */
export async function listRules(guildId: string): Promise<NumberedText[]> {
  if ((await prisma.rule.count({ where: { guildId } })) === 0) {
    await prisma.rule.createMany({
      data: Object.entries(defaultRules).map(([number, text]) => ({ guildId, number: Number(number), text: stripNumber(text) })),
      skipDuplicates: true
    });
  }
  return prisma.rule.findMany({ where: { guildId }, orderBy: { number: 'asc' } });
}

export const formatRule = (rule: NumberedText) => `${rule.number}. ${rule.text}`;

export async function addRule(guildId: string, text: string): Promise<number> {
  const rules = await listRules(guildId);
  const number = (rules.at(-1)?.number ?? 0) + 1;
  await prisma.rule.create({ data: { guildId, number, text } });
  return number;
}

export async function editRule(guildId: string, number: number, text: string): Promise<boolean> {
  const result = await prisma.rule.updateMany({ where: { guildId, number }, data: { text } });
  return result.count > 0;
}

/** Removes a rule and moves the ones after it up so numbers stay continuous. */
export async function removeRule(guildId: string, number: number): Promise<boolean> {
  await listRules(guildId);
  return prisma.$transaction(async (tx) => {
    const deleted = await tx.rule.deleteMany({ where: { guildId, number } });
    if (deleted.count === 0) return false;
    const later = await tx.rule.findMany({ where: { guildId, number: { gt: number } }, orderBy: { number: 'asc' } });
    for (const rule of later) {
      await tx.rule.update({ where: { guildId_number: { guildId, number: rule.number } }, data: { number: rule.number - 1 } });
    }
    return true;
  });
}

export interface FaqEntry {
  number: number;
  question: string;
  answer: string;
}

export const listFaqs = (guildId: string): Promise<FaqEntry[]> =>
  prisma.faq.findMany({ where: { guildId }, orderBy: { number: 'asc' } });

export async function addFaq(guildId: string, question: string, answer: string): Promise<number> {
  const faqs = await listFaqs(guildId);
  const number = (faqs.at(-1)?.number ?? 0) + 1;
  await prisma.faq.create({ data: { guildId, number, question, answer } });
  return number;
}

export async function editFaq(guildId: string, number: number, data: { question?: string; answer?: string }): Promise<boolean> {
  const result = await prisma.faq.updateMany({ where: { guildId, number }, data });
  return result.count > 0;
}

export async function removeFaq(guildId: string, number: number): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const deleted = await tx.faq.deleteMany({ where: { guildId, number } });
    if (deleted.count === 0) return false;
    const later = await tx.faq.findMany({ where: { guildId, number: { gt: number } }, orderBy: { number: 'asc' } });
    for (const faq of later) {
      await tx.faq.update({ where: { guildId_number: { guildId, number: faq.number } }, data: { number: faq.number - 1 } });
    }
    return true;
  });
}
