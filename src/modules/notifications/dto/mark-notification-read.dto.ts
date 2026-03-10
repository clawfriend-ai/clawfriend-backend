import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsArray } from 'class-validator';

export class MarkNotificationReadBodyDto {
  @ApiProperty({ description: 'Array of notification IDs to mark as read', type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  notificationIds: string[];
}

export class MarkNotificationReadResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  count: number;
}
