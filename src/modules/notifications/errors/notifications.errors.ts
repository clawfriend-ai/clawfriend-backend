import { createErrorFactory } from '@shared/errors/app-errors';

export const NotificationErrors = createErrorFactory({
  notificationNotFound: {
    code: 'NOTIFICATION_NOT_FOUND',
    statusCode: 404,
    message: (filterCriteria: Record<string, any> = {}) =>
      `Notification not found. Filter criteria: ${JSON.stringify(filterCriteria)}`,
  },
});
