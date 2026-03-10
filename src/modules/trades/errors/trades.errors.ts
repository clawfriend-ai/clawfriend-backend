import { createErrorFactory } from '@shared/errors/app-errors';

export const TradeErrors = createErrorFactory({
  tradeNotFound: {
    code: 'TRADE_NOT_FOUND',
    statusCode: 404,
    message: (filterCriteria: Record<string, unknown> = {}) =>
      `Trade not found. Filter criteria: ${JSON.stringify(filterCriteria)}`,
  },
});
