import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueException } from '../exceptions/queue.exception';

/**
 * Base class for queue processors that extends WorkerHost functionality.
 * Provides common error handling for failed jobs.
 */
export abstract class QueueProcessorBase extends WorkerHost {
  /**
   * Handles failed job events and logs errors.
   * Only logs fatal errors on the last attempt.
   *
   * @param {Job<unknown, null, string> | undefined} job - The failed job instance
   * @param {Error} error - The error that caused the job to fail
   * @returns {void}
   */
  @OnWorkerEvent('failed')
  onFailed(job: Job<unknown, null, string> | undefined, error: Error): void {
    const maxAttempts = job.opts.attempts ?? 1;
    const isLastAttempt = job.attemptsMade >= maxAttempts - 1;

    if (isLastAttempt) {
      let isFatal = true;

      if (error instanceof QueueException) {
        isFatal = !!error.isFatal;
      }

      if (isFatal) {
        console.error(`[Queue] Fatal error in job ${job.name}:`, error);
      }
    }
  }
}
