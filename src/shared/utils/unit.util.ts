const CENTS_PER_DOLLAR = 100;

/**
 * Convert dollar amount to cents
 */
export function convertToCents(dollars: number): number {
  return Math.round(dollars * CENTS_PER_DOLLAR);
}
