import { createErrorFactory } from '@shared/errors/app-errors';

export const TraderErrors = createErrorFactory({
  traderNotFound: {
    code: 'TRADER_NOT_FOUND',
    statusCode: 404,
    message: (filterCriteria: Record<string, unknown> = {}) =>
      `Trader not found. Filter criteria: ${JSON.stringify(filterCriteria)}`,
  },
});
