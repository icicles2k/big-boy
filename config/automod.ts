import { DAY, HOUR, MINUTE } from '../lib/utils/common';

/** Everything you may want to tweak about the automatic moderation lives here. */
export const automodConfig = {
  /** A message sent this many extra times inside the window is spam. */
  duplicateThreshold: 3,
  duplicateWindowMs: MINUTE,

  maxEmojis: 7,
  maxLines: 6,
  maxCharacters: 2000,

  /** Automod warnings stop counting after this many days. */
  warnExpiresInDays: 1,

  escalation: {
    /** 2 warns within 5 minutes -> 4 hour mute */
    recentWarnWindowMs: 5 * MINUTE,
    recentWarnLimit: 2,
    recentWarnMuteMs: 4 * HOUR,
    /** 3 active warns -> 6 hour mute */
    activeWarnLimit: 3,
    activeWarnMuteMs: 6 * HOUR,
    /** Using a severe word -> 6 hour mute */
    severeWordMuteMs: 6 * HOUR,
    /** 5 automod mutes within 30 days -> ban */
    monthlyMuteLimit: 5,
    monthWindowMs: 30 * DAY
  }
};
