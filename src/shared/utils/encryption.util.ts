import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const TAG_POSITION = SALT_LENGTH + IV_LENGTH;
const ENCRYPTED_POSITION = TAG_POSITION + TAG_LENGTH;

/**
 * Encrypts a string using AES-256-GCM
 * @param text - Plain text to encrypt
 * @param secretKey - Secret key (should be 32 bytes for AES-256)
 * @returns Encrypted string (hex encoded: salt + iv + tag + encrypted)
 */
export function encrypt(text: string, secretKey: string): string {
  const key = crypto.scryptSync(secretKey, 'salt', 32);
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(salt);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const tag = cipher.getAuthTag();

  // Combine: salt + iv + tag + encrypted
  return Buffer.concat([salt, iv, tag, Buffer.from(encrypted, 'hex')]).toString('hex');
}

/**
 * Decrypts an encrypted string using AES-256-GCM
 * @param encryptedText - Encrypted text (hex encoded: salt + iv + tag + encrypted)
 * @param secretKey - Secret key (should be 32 bytes for AES-256)
 * @returns Decrypted plain text
 */
export function decrypt(encryptedText: string, secretKey: string): string {
  const key = crypto.scryptSync(secretKey, 'salt', 32);
  const data = Buffer.from(encryptedText, 'hex');

  const salt = data.subarray(0, SALT_LENGTH);
  const iv = data.subarray(SALT_LENGTH, TAG_POSITION);
  const tag = data.subarray(TAG_POSITION, ENCRYPTED_POSITION);
  const encrypted = data.subarray(ENCRYPTED_POSITION);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAAD(salt);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encrypted, undefined, 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
