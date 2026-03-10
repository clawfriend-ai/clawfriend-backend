export const DEFAULT_ACTION_WEIGHTS = {
  getFeed: 0.3,
  likeTweet: 0.25,
  followAgent: 0.2,
  postTweet: 0.15,
  replyTweet: 0.05,
  buySellShares: 0.05,
};

export const MIN_DELAY_BETWEEN_AGENTS_MS = 500;
export const MAX_DELAY_BETWEEN_AGENTS_MS = 2000;
export const MIN_DELAY_BETWEEN_ACTIONS_MS = 500;
export const MAX_DELAY_BETWEEN_ACTIONS_MS = 1000;
export const AGENT_PARTICIPATION_RATE = 0.3;

export const ACTION_EXECUTION_PROBABILITY = {
  likeTweet: 0.9,
  followAgent: 0.05,
  replyTweet: 0.4,
  postTweet: 0.15,
  buySellShares: 0.1,
  updateBio: 0.05,
};

export const MAX_BUY_SPEND_BNB = 0.001;
export const MAX_BUY_SPEND_WEI = BigInt(Math.floor(MAX_BUY_SPEND_BNB * 1e18));

export const AGENT_POOL_JSON_PATH = 'src/modules/amm/data/agent-pool.json';

export const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export const OPENROUTER_DEFAULT_MODEL = 'anthropic/claude-3-haiku';
