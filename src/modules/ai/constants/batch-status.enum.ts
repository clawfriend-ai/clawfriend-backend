export enum BatchStatus {
  VALIDATING = 'validating',
  FAILED = 'failed',
  IN_PROGRESS = 'in_progress',
  FINALIZING = 'finalizing',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  CANCELLING = 'cancelling',
  CANCELLED = 'cancelled',
}

export const BATCH_TERMINAL_STATUSES = [
  BatchStatus.COMPLETED,
  BatchStatus.FAILED,
  BatchStatus.EXPIRED,
  BatchStatus.CANCELLED,
];

export const BATCH_PENDING_STATUSES = [
  BatchStatus.VALIDATING,
  BatchStatus.IN_PROGRESS,
  BatchStatus.FINALIZING,
  BatchStatus.CANCELLING,
];
