import { HttpException, HttpStatus } from '@nestjs/common';

export class SyncErrorException extends HttpException {
  constructor(message: string, details?: any) {
    super(
      {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: `Sync Error: ${message}`,
        details,
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
