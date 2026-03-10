import { HttpException, HttpStatus } from '@nestjs/common';

export class ProviderErrorException extends HttpException {
  constructor(provider: string, message: string, status: HttpStatus = HttpStatus.BAD_GATEWAY) {
    super(
      {
        statusCode: status,
        message: `Provider Error [${provider}]: ${message}`,
        provider,
      },
      status,
    );
  }
}
