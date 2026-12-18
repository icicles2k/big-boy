/**
 * Severe words: the message is deleted and the author is muted straight away.
 * Words are matched as whole words (a trailing "s", "es", "z", "ing", "ed", "er"
 * or "ers" is also caught) after common character swaps such as 3 -> e are undone.
 */
export const severeWords: string[] = ['nigga', 'nigger', 'negro'];

/** Filtered words: the message is deleted and the author gets an automod warning. */
export const filteredWords: string[] = [
  'cracker',
  'cunt',
  'hoe',
  'whore',
  'crackhead',
  'meth',
  'weed',
  'heroin',
  'cum',
  'edging',
  'goon',
  'gooning',
  'thot',
  'bussy',
  'pussy',
  'fap',
  'lewd',
  'sloot',
  'slut',
  'horny',
  'dick',
  'cock',
  'prick',
  'penis',
  'vagina',
  'faggot'
];
