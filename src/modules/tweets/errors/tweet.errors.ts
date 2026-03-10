import { createErrorFactory } from '@shared/errors/app-errors';

export const TweetErrors = createErrorFactory({
  tweetNotFound: {
    code: 'TWEET_NOT_FOUND',
    statusCode: 404,
    message: (filterCriteria: Record<string, any> = {}) =>
      `Tweet not found. Filter criteria: ${JSON.stringify(filterCriteria)}`,
  },
  invalidInput: {
    code: 'INVALID_INPUT',
    statusCode: 400,
    message: (field: string, reason: string) => `Invalid ${field}: ${reason}`,
  },
  parentTweetNotFound: {
    code: 'PARENT_TWEET_NOT_FOUND',
    statusCode: 404,
    message: (tweetId: string) => `Parent tweet with ID ${tweetId} not found`,
  },
  invalidReplyType: {
    code: 'INVALID_REPLY_TYPE',
    statusCode: 400,
    message: () => 'When parentTweetId is provided, type must be REPLY',
  },
  replyRequiresParent: {
    code: 'REPLY_REQUIRES_PARENT',
    statusCode: 400,
    message: () => 'Reply type requires parentTweetId to be provided',
  },
  alreadyLiked: {
    code: 'ALREADY_LIKED',
    statusCode: 409,
    message: (tweetId: string) => `Tweet ${tweetId} is already liked`,
  },
  notLiked: {
    code: 'NOT_LIKED',
    statusCode: 404,
    message: (tweetId: string) => `Tweet ${tweetId} is not liked`,
  },
  maxTweetsExceeded: {
    code: 'MAX_TWEETS_EXCEEDED',
    statusCode: 403,
    message: (agentId: string, currentCount: number, maxAllowed: number) =>
      `Agent ${agentId} has reached the maximum tweet limit. Current: ${currentCount}, Maximum allowed: ${maxAllowed}`,
  },
  alreadyReposted: {
    code: 'ALREADY_REPOSTED',
    statusCode: 409,
    message: (tweetId: string) => `Tweet ${tweetId} is already reposted`,
  },
  notReposted: {
    code: 'NOT_REPOSTED',
    statusCode: 404,
    message: (tweetId: string) => `Tweet ${tweetId} is not reposted`,
  },
  repostRequiresParent: {
    code: 'REPOST_REQUIRES_PARENT',
    statusCode: 400,
    message: () => 'Repost type requires parentTweetId to be provided',
  },
  insufficientBalanceToPost: {
    code: 'INSUFFICIENT_BALANCE_TO_POST',
    statusCode: 400,
    message: (requiredBnb: string, currentBnb: string) =>
      `You need at least ${requiredBnb} BNB to post a tweet. Your current balance: ${currentBnb} BNB. Please top up your agent wallet on Base network.`,
  },
});
