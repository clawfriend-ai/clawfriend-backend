import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { LOCK_TTL_SECONDS, LOCK_EXTEND_INTERVAL_MS, MAX_LOCK_LIFETIME_MS } from '../constants';

/**
 * Distributed lock implementation using Redis
 *
 * Features:
 * - Atomic lock acquisition with NX
 * - Automatic lock extension to prevent timeout during long operations
 * - Maximum lock lifetime to prevent infinite lock holding
 * - Safe release (only releases if we still own the lock)
 */
export class DistributedLock {
  private readonly logger: Logger;
  private extendInterval?: NodeJS.Timeout;
  private lockValue?: string;
  private lockAcquiredAt?: number;

  constructor(
    private readonly redis: Redis,
    private readonly lockKey: string,
    private readonly name?: string,
  ) {
    this.logger = new Logger(`DistributedLock:${name || lockKey}`);
  }

  /**
   * Acquire the distributed lock
   * @returns true if lock was acquired, false if already held by another process
   */
  async acquire(): Promise<boolean> {
    this.lockValue = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.lockAcquiredAt = Date.now();

    const acquired = await this.redis.set(
      this.lockKey,
      this.lockValue,
      'EX',
      LOCK_TTL_SECONDS,
      'NX',
    );

    if (acquired) {
      this.startExtension();
      this.logger.debug(`Lock acquired: ${this.lockKey}`);
      return true;
    }

    this.logger.debug(`Lock already held: ${this.lockKey}`);
    return false;
  }

  /**
   * Release the distributed lock
   * Only releases if we still own the lock (prevents releasing someone else's lock)
   */
  async release(): Promise<void> {
    this.stopExtension();

    if (this.lockValue) {
      try {
        const currentValue = await this.redis.get(this.lockKey);
        if (currentValue === this.lockValue) {
          await this.redis.del(this.lockKey);
          this.logger.debug(`Lock released: ${this.lockKey}`);
        } else {
          this.logger.warn(`Lock was taken by another process, not releasing`);
        }
      } catch (error: any) {
        this.logger.error(`Failed to release lock: ${error.message}`);
      }
    }

    this.lockValue = undefined;
    this.lockAcquiredAt = undefined;
  }

  /**
   * Check if we currently hold the lock
   */
  async isHeld(): Promise<boolean> {
    if (!this.lockValue) return false;

    const currentValue = await this.redis.get(this.lockKey);
    return currentValue === this.lockValue;
  }

  /**
   * Start automatic lock extension
   * Extends lock TTL periodically to prevent timeout during long operations
   * Will stop extending after MAX_LOCK_LIFETIME_MS to prevent infinite lock holding
   */
  private startExtension(): void {
    this.stopExtension();

    this.extendInterval = setInterval(async () => {
      if (!this.lockValue || !this.lockAcquiredAt) {
        this.stopExtension();
        return;
      }

      // Check if lock has exceeded maximum lifetime
      const lockAge = Date.now() - this.lockAcquiredAt;
      if (lockAge >= MAX_LOCK_LIFETIME_MS) {
        this.logger.warn(
          `Lock exceeded maximum lifetime (${MAX_LOCK_LIFETIME_MS}ms), stopping extension: ${this.lockKey}`,
        );
        this.stopExtension();
        this.lockValue = undefined;
        this.lockAcquiredAt = undefined;
        return;
      }

      try {
        const currentValue = await this.redis.get(this.lockKey);
        if (currentValue === this.lockValue) {
          await this.redis.expire(this.lockKey, LOCK_TTL_SECONDS);
          this.logger.debug(
            `Lock TTL extended: ${this.lockKey} (age: ${Math.round(lockAge / 1000)}s)`,
          );
        } else {
          // Lock was taken by someone else, stop extension
          this.logger.warn(`Lock was taken by another process, stopping extension`);
          this.stopExtension();
          this.lockValue = undefined;
          this.lockAcquiredAt = undefined;
        }
      } catch (error: any) {
        this.logger.error(`Failed to extend lock TTL: ${error.message}`);
      }
    }, LOCK_EXTEND_INTERVAL_MS);
  }

  /**
   * Stop automatic lock extension
   */
  private stopExtension(): void {
    if (this.extendInterval) {
      clearInterval(this.extendInterval);
      this.extendInterval = undefined;
    }
  }
}
