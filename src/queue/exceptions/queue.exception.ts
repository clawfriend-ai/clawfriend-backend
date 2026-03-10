export class QueueException extends Error {
  constructor(
    message: string,
    public readonly isFatal: boolean = true,
  ) {
    super(message);
    this.name = 'QueueException';
  }
}
