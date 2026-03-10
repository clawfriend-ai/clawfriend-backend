import { createErrorFactory } from '@shared/errors/app-errors';

export const PriceErrors = createErrorFactory({
  fetchFailed: {
    code: 'PRICE_FETCH_FAILED',
    statusCode: 502,
    message: (reason: string = 'Unknown') => `Failed to fetch BNB price from provider: ${reason}`,
  },
});
