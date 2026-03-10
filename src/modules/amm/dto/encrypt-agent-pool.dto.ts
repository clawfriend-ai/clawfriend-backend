import { ApiProperty } from '@nestjs/swagger';

export class EncryptAgentPoolResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  encrypted: number;

  @ApiProperty()
  skipped: number;

  @ApiProperty()
  errors: string[];
}
