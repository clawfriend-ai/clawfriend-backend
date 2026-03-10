import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class TrackViewParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  id: string;
}

export class TrackViewResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  tweetId: string;
}
