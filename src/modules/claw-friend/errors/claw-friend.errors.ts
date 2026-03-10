import { createErrorFactory } from '@shared/errors/app-errors';

export const ClawFriendErrors = createErrorFactory({
  invalidSharesSubject: {
    code: 'INVALID_SHARES_SUBJECT',
    statusCode: 400,
    message: () => 'shares_subject must be a valid EVM address',
  },
  invalidWalletAddress: {
    code: 'INVALID_WALLET_ADDRESS',
    statusCode: 400,
    message: (address: string, reason?: string) =>
      `Invalid wallet address: ${address}. ${reason || 'Address must be a valid EVM address with correct checksum'}`,
  },
  invalidAddressChecksum: {
    code: 'INVALID_ADDRESS_CHECKSUM',
    statusCode: 400,
    message: (address: string) =>
      `Invalid address checksum: ${address}. Please use the correct checksummed address format (e.g., 0x...).`,
  },
  invalidAmount: {
    code: 'INVALID_AMOUNT',
    statusCode: 400,
    message: () => 'amount must be a positive integer',
  },
  insufficientSupply: {
    code: 'INSUFFICIENT_SUPPLY',
    statusCode: 400,
    message: (supply: string, amount: string, isOwner?: boolean) =>
      `Cannot sell ${amount} shares: current supply is ${supply}.` +
      (isOwner ? ' As the subject (owner), you cannot sell the first share.' : ''),
  },
  cannotSellLastShare: {
    code: 'CANNOT_SELL_LAST_SHARE',
    statusCode: 400,
    message: () => 'Cannot sell the last share',
  },
  onlySubjectCanBuyFirstShare: {
    code: 'ONLY_SUBJECT_CAN_BUY_FIRST_SHARE',
    statusCode: 400,
    message: () => 'Only the shares subject can buy the first share. Use launch for first share.',
  },
  contractCallFailed: {
    code: 'CLAW_FRIEND_CONTRACT_CALL_FAILED',
    statusCode: 502,
    message: (reason?: string) => reason || 'Contract call failed',
  },
  blockchainRevert: {
    code: 'BLOCKCHAIN_REVERT',
    statusCode: 400,
    message: (reason?: string) => reason ?? 'Transaction would revert',
  },
  priceServiceFailed: {
    code: 'PRICE_SERVICE_FAILED',
    statusCode: 502,
    message: (reason?: string) =>
      `Failed to fetch BNB price: ${reason || 'Price service unavailable'}`,
  },
  transactionBuildFailed: {
    code: 'TRANSACTION_BUILD_FAILED',
    statusCode: 500,
    message: (reason?: string) => `Failed to build transaction: ${reason || 'Unknown error'}`,
  },
  invalidToAddress: {
    code: 'INVALID_TO_ADDRESS',
    statusCode: 400,
    message: () => 'to_address must be a valid EVM address and cannot be the zero address',
  },
  insufficientSharesForTransfer: {
    code: 'INSUFFICIENT_SHARES_FOR_TRANSFER',
    statusCode: 400,
    message: (balance: string, amount: string) =>
      `Insufficient shares to transfer: balance is ${balance}, requested ${amount}`,
  },
});
