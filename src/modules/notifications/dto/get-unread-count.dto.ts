import { ApiProperty } from '@nestjs/swagger';

export class GetUnreadCountResponseDto {
  @ApiProperty()
  count: number;
}
