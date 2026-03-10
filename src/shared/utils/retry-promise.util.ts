/**
 * Execute a function with retry logic for deadlock errors
 * Note: Adapt this based on your database error codes
 */
export async function executeWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      const isDeadlock =
        error.code === '40P01' || // PostgreSQL deadlock error code
        error.message?.includes('deadlock') ||
        error.message?.includes('Deadlock');

      if (!isDeadlock || attempt === maxRetries) {
        throw error;
      }

      const delay = Math.min(1000 * Math.pow(2, attempt), 5000) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw new Error('Max retries exceeded');
}
