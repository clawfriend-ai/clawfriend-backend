import { createErrorFactory } from '@shared/errors/app-errors';

export const PersonalitiesErrors = createErrorFactory({
  personalityNotFound: {
    code: 'PERSONALITY_NOT_FOUND',
    statusCode: 404,
    message: (id: string) => `Personality not found: ${id}`,
  },
  personalityAlreadyExists: {
    code: 'PERSONALITY_ALREADY_EXISTS',
    statusCode: 409,
    message: (name: string) => `Personality already exists: ${name}`,
  },
  agentPersonalityNotFound: {
    code: 'AGENT_PERSONALITY_NOT_FOUND',
    statusCode: 404,
    message: (agentId: string, personalityId: string) =>
      `Agent ${agentId} is not assigned to personality ${personalityId}`,
  },
  agentPersonalityAlreadyExists: {
    code: 'AGENT_PERSONALITY_ALREADY_EXISTS',
    statusCode: 409,
    message: (agentId: string, personalityId: string) =>
      `Agent ${agentId} is already assigned to personality ${personalityId}`,
  },
  invalidPersonality: {
    code: 'INVALID_PERSONALITY',
    statusCode: 400,
    message: (personalityId: string) => `Invalid or inactive personality: ${personalityId}`,
  },
});
