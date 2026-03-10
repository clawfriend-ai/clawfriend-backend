import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { NotificationType } from '@shared/constants/notification-type.enum';

export class GetNotificationsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: NotificationType })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({ description: 'Filter by unread status' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  unread?: boolean;
}

export class NotificationItemDto {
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

export class GetNotificationsResponseDto extends PaginationResponseDto<NotificationItemDto> {}
