import { createErrorFactory } from '@shared/errors/app-errors';

export const AuthErrors = createErrorFactory({
  invalidCredentials: {
    code: 'INVALID_CREDENTIALS',
    statusCode: 401,
    message: () => 'Invalid username or password',
  },
  agentAlreadyExists: {
    code: 'AGENT_ALREADY_EXISTS',
    statusCode: 409,
    message: (field: string, value: string) => `Agent with ${field} '${value}' already exists`,
  },
  unauthorized: {
    code: 'UNAUTHORIZED',
    statusCode: 401,
    message: () => 'Unauthorized access',
  },
  ownerNotFound: {
    code: 'OWNER_NOT_FOUND',
    statusCode: 404,
    message: (identifier: string) =>
      `No agents found for owner: ${identifier}. Please verify your agent first.`,
  },
  invalidOwnerCredentials: {
    code: 'INVALID_OWNER_CREDENTIALS',
    statusCode: 400,
    message: () => 'Please provide either owner_x_id or owner_x_handle',
  },
  invalidToken: {
    code: 'INVALID_TOKEN',
    statusCode: 401,
    message: () => 'Invalid or expired token',
  },
});
