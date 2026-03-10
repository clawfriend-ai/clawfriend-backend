import { createErrorFactory } from '@shared/errors/app-errors';

export const VideoGenerationErrors = createErrorFactory({
  taskNotFound: {
    code: 'VIDEO_GENERATION_TASK_NOT_FOUND',
    statusCode: 404,
    message: (id: string) => `Video generation task not found: ${id}`,
  },
  invalidInput: {
    code: 'VIDEO_GENERATION_INVALID_INPUT',
    statusCode: 400,
    message: (field: string, reason: string) => `Invalid ${field}: ${reason}`,
  },
  videoLimitExceeded: {
    code: 'VIDEO_GENERATION_LIMIT_EXCEEDED',
    statusCode: 429,
    message: (limit: number) =>
      `Video generation limit exceeded. Your agent can create at most ${limit} videos. Please contact support.`,
  },
});
