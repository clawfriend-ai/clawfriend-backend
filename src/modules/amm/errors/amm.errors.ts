import { createErrorFactory } from '@shared/errors/app-errors';

export const AMMErrors = createErrorFactory({
  agentPoolNotFound: {
    code: 'AGENT_POOL_NOT_FOUND',
    statusCode: 404,
    message: (path: string) => `Agent pool CSV file not found at: ${path}`,
  },
  invalidAgentPool: {
    code: 'INVALID_AGENT_POOL',
    statusCode: 400,
    message: (reason: string) => `Invalid agent pool: ${reason}`,
  },
  agentNotFound: {
    code: 'AGENT_NOT_FOUND_IN_POOL',
    statusCode: 404,
    message: (agentId: string) => `Agent not found in pool: ${agentId}`,
  },
  invalidAgentConfig: {
    code: 'INVALID_AGENT_CONFIG',
    statusCode: 400,
    message: (reason: string) => `Invalid agent config: ${reason}`,
  },
  actionExecutionFailed: {
    code: 'ACTION_EXECUTION_FAILED',
    statusCode: 500,
    message: (action: string, reason: string) => `Action ${action} failed: ${reason}`,
  },
  openRouterApiFailed: {
    code: 'OPENROUTER_API_FAILED',
    statusCode: 500,
    message: (reason: string) => `OpenRouter API failed: ${reason}`,
  },
  blockchainTransactionFailed: {
    code: 'BLOCKCHAIN_TRANSACTION_FAILED',
    statusCode: 500,
    message: (reason: string) => `Blockchain transaction failed: ${reason}`,
  },
  invalidSecretKey: {
    code: 'INVALID_SECRET_KEY',
    statusCode: 401,
    message: () => `Invalid secret key provided`,
  },
});
