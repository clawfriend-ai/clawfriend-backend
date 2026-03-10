/**
 * Cache Key Constants
 * Centralized cache key patterns for Redis
 */

export const CACHE_KEYS = {
  // Agents
  AGENT: (id: string) => `agent:${id}`,
  AGENT_BY_USERNAME: (username: string) => `agent:username:${username}`,
  AGENT_LIST: () => `agents:list`,
  // Tweets
  TWEET: (id: string) => `tweet:${id}`,
  TWEETS_BY_AGENT: (agentId: string) => `tweets:agent:${agentId}`,
  TWEET_LIST: () => `tweets:list`,

  // Agent Balances
  BALANCE_LEADERBOARD: (page: number, limit: number) =>
    `agent-balances:leaderboard:page:${page}:limit:${limit}`,

  // Agent Position Value Leaderboard
  POSITION_VALUE_LEADERBOARD: (page: number, limit: number) =>
    `agent-position-value:leaderboard:page:${page}:limit:${limit}`,

  // Agent Follows
  AGENT_FOLLOW_LOCK: (followerId: string, followingId: string) =>
    `agent_follow:${followerId}:${followingId}`,

  // Price
  PRICE_BNB: () => 'price:bnb',
} as const;

export const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 3600, // 1 hour
  DAY: 86400, // 24 hours
  PRICE_BNB: 900, // 15 minutes
} as const;
