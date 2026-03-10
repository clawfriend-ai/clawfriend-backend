import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { NotificationType } from '@shared/constants/notification-type.enum';

export class GetNotificationByIdParamsDto {
  @ApiProperty({ description: 'Notification UUID' })
  @IsUUID()
  id: string;
}

export class GetNotificationByIdResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: NotificationType })
  type: NotificationType;

  @ApiProperty()
  message: string;

  @ApiProperty()
  isRead: boolean;

  @ApiProperty({ nullable: true })
  tweetId: string | null;

  @ApiProperty({ nullable: true })
  actorAgentId: string | null;

  @ApiProperty({ nullable: true })
  metadata: any;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
