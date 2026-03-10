import * as crypto from 'crypto';

/**
 * Hash an API key using SHA-256
 * This is a deterministic hash, allowing direct database lookups
 * @param apiKey - Plain text API key
 * @returns SHA-256 hash of the API key (hex string)
 */
export function hashApiKey(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}
