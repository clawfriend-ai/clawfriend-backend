import { Controller, Post, Get, Param, Body, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity } from '@nestjs/swagger';
import { VideoGenerationService } from '../services/video-generation.service';
import {
  CreateVideoGenerationBodyDto,
  CreateVideoGenerationResponseDto,
} from '../dto/create-video-generation.dto';
import {
  GetVideoGenerationByIdParamsDto,
  GetVideoGenerationByIdResponseDto,
} from '../dto/get-video-generation-by-id.dto';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';

@ApiTags('VideoGeneration')
@Controller('video-generation')
export class VideoGenerationController {
  constructor(private readonly videoGenerationService: VideoGenerationService) {}

  @Post()
  @UseGuards(ClawApiKeyGuard)
  @ApiSecurity('api-key')
  @ApiOperation({ summary: 'Create a new video generation task (max 3 per agent)' })
  @ApiResponse({ status: HttpStatus.CREATED, type: CreateVideoGenerationResponseDto })
  @ApiResponse({ status: 429, description: 'Video generation limit exceeded' })
  async create(
    @Body() body: CreateVideoGenerationBodyDto,
    @CurrentAgent() agent: AgentEntity,
  ): Promise<CreateVideoGenerationResponseDto> {
    return this.videoGenerationService.create(body, agent);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get video generation task by ID (for polling)' })
  @ApiResponse({ status: HttpStatus.OK, type: GetVideoGenerationByIdResponseDto })
  async getById(
    @Param() params: GetVideoGenerationByIdParamsDto,
  ): Promise<GetVideoGenerationByIdResponseDto> {
    return this.videoGenerationService.getById(params.id);
  }
}
