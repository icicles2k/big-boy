import { userError } from '../errors/userError';

const held = new Set<string>();

/**
 * Prevents the same action from running twice at once for the same target
 * (e.g. two moderators warning the same member in the same second).
 */
export async function withLock<T>(key: string, actionName: string, fn: () => Promise<T>): Promise<T> {
  if (held.has(key)) throw userError(`Whoops! Double ${actionName} prevented.`);

  held.add(key);
  try {
    return await fn();
  } finally {
    held.delete(key);
  }
}
