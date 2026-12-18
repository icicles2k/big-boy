const SWAPS: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's'
};

/** Lowercases, strips accents/zero-width characters and undoes common character swaps. */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[̀-ͯ​-‏⁠﻿]/g, '')
    .replace(/[013457@$]/g, (char) => SWAPS[char] ?? char);
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds a function that returns the first listed word found in a text, or null.
 * Whole words only, so "document" does not trigger "cum" and "method" does not trigger "meth".
 */
export function createWordMatcher(words: string[]): (text: string) => string | null {
  const patterns = words.map((word) => ({
    word,
    regex: new RegExp(`(?<![a-z])${escapeRegex(word)}(?:s|es|z|ing|ed|er|ers)?(?![a-z])`)
  }));

  return (text: string) => {
    const normalized = normalize(text).replace(/\s+/g, ' ');
    return patterns.find(({ regex }) => regex.test(normalized))?.word ?? null;
  };
}
