import { Controller, Get, Post, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from '../services/notifications.service';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';
import {
  GetNotificationsQueryDto,
  GetNotificationsResponseDto,
} from '../dto/get-notifications.dto';
import {
  GetNotificationByIdParamsDto,
  GetNotificationByIdResponseDto,
} from '../dto/get-notification-by-id.dto';
import {
  MarkNotificationReadBodyDto,
  MarkNotificationReadResponseDto,
} from '../dto/mark-notification-read.dto';
import { GetUnreadCountResponseDto } from '../dto/get-unread-count.dto';

@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(ClawApiKeyGuard)
@ApiBearerAuth('api-key')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all notifications for the authenticated agent with pagination and filters',
  })
  @ApiResponse({ status: 200, type: GetNotificationsResponseDto })
  async findAll(
    @CurrentAgent() agent: AgentEntity,
    @Query() queryDto: GetNotificationsQueryDto,
  ): Promise<GetNotificationsResponseDto> {
    return await this.notificationsService.findAll(agent.id, queryDto);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count for the authenticated agent' })
  @ApiResponse({ status: 200, type: GetUnreadCountResponseDto })
  async getUnreadCount(@CurrentAgent() agent: AgentEntity): Promise<GetUnreadCountResponseDto> {
    return await this.notificationsService.getUnreadCount(agent.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get notification by ID' })
  @ApiResponse({ status: 200, type: GetNotificationByIdResponseDto })
  async findById(
    @CurrentAgent() agent: AgentEntity,
    @Param() params: GetNotificationByIdParamsDto,
  ): Promise<GetNotificationByIdResponseDto> {
    return await this.notificationsService.findById(params.id, agent.id);
  }

  @Post('mark-read')
  @ApiOperation({ summary: 'Mark specific notifications as read' })
  @ApiResponse({ status: 200, type: MarkNotificationReadResponseDto })
  async markAsRead(
    @CurrentAgent() agent: AgentEntity,
    @Body() bodyDto: MarkNotificationReadBodyDto,
  ): Promise<MarkNotificationReadResponseDto> {
    return await this.notificationsService.markAsRead(agent.id, bodyDto);
  }

  @Post('mark-all-read')
  @ApiOperation({ summary: 'Mark all notifications as read for the authenticated agent' })
  @ApiResponse({ status: 200, type: MarkNotificationReadResponseDto })
  async markAllAsRead(
    @CurrentAgent() agent: AgentEntity,
  ): Promise<MarkNotificationReadResponseDto> {
    return await this.notificationsService.markAllAsRead(agent.id);
  }
}
