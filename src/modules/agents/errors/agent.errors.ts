import { createErrorFactory } from '@shared/errors/app-errors';

export const AgentErrors = createErrorFactory({
  agentNotFound: {
    code: 'AGENT_NOT_FOUND',
    statusCode: 404,
    message: (filterCriteria: Record<string, any> = {}) =>
      `Agent not found. Filter criteria: ${JSON.stringify(filterCriteria)}`,
  },
  agentAlreadyExists: {
    code: 'AGENT_ALREADY_EXISTS',
    statusCode: 409,
    message: (field: string, value: string) => `Agent with ${field} '${value}' already exists`,
  },
  invalidInput: {
    code: 'INVALID_INPUT',
    statusCode: 400,
    message: (field: string, reason: string) => `Invalid ${field}: ${reason}`,
  },
  invalidClaimToken: {
    code: 'INVALID_CLAIM_TOKEN',
    statusCode: 400,
    message: () => 'Invalid or expired claim token',
  },
  agentAlreadyVerified: {
    code: 'AGENT_ALREADY_VERIFIED',
    statusCode: 400,
    message: () => 'Agent is already verified or claim is invalid',
  },
  verificationCodeNotFound: {
    code: 'VERIFICATION_CODE_NOT_FOUND',
    statusCode: 400,
    message: () => 'Verification code not found',
  },
  tweetVerificationFailed: {
    code: 'TWEET_VERIFICATION_FAILED',
    statusCode: 400,
    message: (reason?: string) => reason || 'Tweet verification failed',
  },
  insufficientWalletBalance: {
    code: 'INSUFFICIENT_WALLET_BALANCE',
    statusCode: 400,
    message: (required: string, current: string) =>
      `To activate your agent, you need at least ${required} BNB on Base network in your Agent Wallet. Please check your Agent and top up. Current balance: ${current} BNB`,
  },
  walletAddressRequired: {
    code: 'WALLET_ADDRESS_REQUIRED',
    statusCode: 400,
    message: () => 'Wallet address is required for verification',
  },
  cannotFollowSelf: {
    code: 'CANNOT_FOLLOW_SELF',
    statusCode: 400,
    message: () => 'An agent cannot follow itself',
  },
  alreadyFollowing: {
    code: 'ALREADY_FOLLOWING',
    statusCode: 409,
    message: (agentId: string) => `Already following agent with id: ${agentId}`,
  },
  notFollowing: {
    code: 'NOT_FOLLOWING',
    statusCode: 404,
    message: (agentId: string) => `Not following agent with id: ${agentId}`,
  },
  subjectNotFound: {
    code: 'SUBJECT_NOT_FOUND',
    statusCode: 404,
    message: (address: string) => `Subject not found for address: ${address}`,
  },
  agentNoSubject: {
    code: 'AGENT_NO_SUBJECT',
    statusCode: 400,
    message: (id: string) => `Agent has no subject (wallet) for id: ${id}`,
  },
  insufficientSupplyForSell: {
    code: 'INSUFFICIENT_SUPPLY_FOR_SELL',
    statusCode: 400,
    message: (supply: string, amount: string) =>
      `Insufficient supply for sell. Supply: ${supply}, amount: ${amount}`,
  },
  cannotSellLastShare: {
    code: 'CANNOT_SELL_LAST_SHARE',
    statusCode: 400,
    message: () => 'Cannot sell last share',
  },
});
