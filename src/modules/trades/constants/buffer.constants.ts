export const BUFFER_NAMES = {
  TRADES: 'trades',
  SHARE_HOLDERS: 'share_holders',
} as const;

export const BUFFER_CONFIG = {
  MAX_WAIT_MS: 5000,
  MAX_BATCH_SIZE: 1000,
} as const;
