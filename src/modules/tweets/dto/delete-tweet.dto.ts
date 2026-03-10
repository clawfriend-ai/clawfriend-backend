import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class DeleteTweetParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  @IsNotEmpty()
  id: string;
}

export class DeleteTweetResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  id: string;

  @ApiProperty({ description: 'Success message' })
  message: string;
}
