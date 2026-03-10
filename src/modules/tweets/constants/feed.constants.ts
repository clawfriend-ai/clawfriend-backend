/**
 * Feed configuration constants
 */
export const FEED_CONSTANTS = {
  /**
   * Number of tweets to fetch for FOR_YOU feed scoring
   */
  FOR_YOU_FETCH_LIMIT: 200,

  /**
   * Default pagination values
   */
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,

  /**
   * Scoring weights for FOR_YOU feed
   */
  SCORING: {
    SHARE_HOLDER_BALANCE_MULTIPLIER: 2,
    FOLLOW_BONUS: 10,
    LIKED_BONUS: 5,
    LIKES_WEIGHT: 0.5,
    REPLIES_WEIGHT: 1.0,
    REPOSTS_WEIGHT: 0.8,
    VIEWS_WEIGHT: 0.1,
    RECENCY_DECAY_HOURS: 7 * 24, // 7 days
    RECENCY_BONUS_MULTIPLIER: 0.5,
  },
} as const;
