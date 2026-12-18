import type { PendingLink } from '@prisma/client';
import { prisma } from '../database/prisma';
import { randomCode } from '../utils/common';

const DOMAIN = /^(?=.{3,100}$)([a-z0-9-]+\.)+[a-z]{2,}$/;

/** "https://www.Example.com/path?x" -> "example.com". Returns null when it is not a domain. */
export function normalizeDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^<|>$/g, '')
    .replace(/^[a-z]+:\/\//, '')
    .split(/[/?#:]/)[0]
    .replace(/^www\./, '');
  return DOMAIN.test(host) ? host : null;
}

/** Links to these hosts are always fine (their own domain and subdomains). */
class LinkService {
  private domains = new Set<string>();

  public async load(): Promise<void> {
    this.domains = new Set((await prisma.linkWhitelist.findMany()).map((entry) => entry.domain));
  }

  /** True when the host, or a parent domain of it, is on the whitelist. */
  public isAllowed(host: string): boolean {
    const clean = host.toLowerCase().replace(/^www\./, '');
    const parts = clean.split('.');
    for (let i = 0; i < parts.length - 1; i++) {
      if (this.domains.has(parts.slice(i).join('.'))) return true;
    }
    return false;
  }

  public async list(): Promise<string[]> {
    return (await prisma.linkWhitelist.findMany({ orderBy: { domain: 'asc' } })).map((entry) => entry.domain);
  }

  /** @returns false when it was already whitelisted. */
  public async add(domain: string, addedBy: string): Promise<boolean> {
    if (this.domains.has(domain)) return false;
    await prisma.linkWhitelist.upsert({ where: { domain }, create: { domain, addedBy }, update: {} });
    this.domains.add(domain);
    return true;
  }

  public async remove(domain: string): Promise<boolean> {
    const result = await prisma.linkWhitelist.deleteMany({ where: { domain } });
    this.domains.delete(domain);
    return result.count > 0;
  }

  /** Puts a blocked link in the queue (once per user and domain). Returns the queue entry. */
  public async submit(input: {
    guildId: string;
    url: string;
    domain: string;
    userId: string;
    username: string;
    channelId: string;
  }): Promise<{ entry: PendingLink; created: boolean }> {
    const existing = await prisma.pendingLink.findFirst({
      where: { guildId: input.guildId, userId: input.userId, domain: input.domain }
    });
    if (existing) return { entry: existing, created: false };

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const entry = await prisma.pendingLink.create({ data: { id: randomCode(8), ...input, url: input.url.slice(0, 500) } });
        return { entry, created: true };
      } catch (error) {
        if ((error as { code?: string }).code !== 'P2002' || attempt === 4) throw error;
      }
    }
    throw new Error('Could not generate a unique link ID.');
  }

  public pending(guildId: string): Promise<PendingLink[]> {
    return prisma.pendingLink.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });
  }

  public findPending(guildId: string, id: string): Promise<PendingLink | null> {
    return prisma.pendingLink.findFirst({ where: { guildId, id: id.trim().toUpperCase() } });
  }

  /** Whitelists the domain and clears every queued link for it. Returns how many entries were cleared. */
  public async approve(entry: PendingLink, addedBy: string): Promise<number> {
    await this.add(entry.domain, addedBy);
    const result = await prisma.pendingLink.deleteMany({ where: { guildId: entry.guildId, domain: entry.domain } });
    return result.count;
  }

  public async deny(entry: PendingLink): Promise<void> {
    await prisma.pendingLink.deleteMany({ where: { id: entry.id } });
  }

  /** @returns the domains that were approved. */
  public async approveAll(guildId: string, addedBy: string): Promise<string[]> {
    const entries = await this.pending(guildId);
    const domains = [...new Set(entries.map((entry) => entry.domain))];
    for (const domain of domains) await this.add(domain, addedBy);
    await prisma.pendingLink.deleteMany({ where: { guildId } });
    return domains;
  }

  public async denyAll(guildId: string): Promise<number> {
    return (await prisma.pendingLink.deleteMany({ where: { guildId } })).count;
  }
}

export const linkService = new LinkService();
