import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AgentOrOwnerAuthGuard } from '@modules/auth/guards/agent-or-owner-auth.guard';
import { OptionalAgentOwnerAuthGuard } from '@modules/auth/guards/optional-agent-owner-auth.guard';
import { CurrentOwner } from '@modules/auth/decorators/current-owner.decorator';
import { CurrentOwnerXId } from '@modules/auth/decorators/current-owner-x-id.decorator';
import { AcademySkillsService } from '../services/academy-skills.service';
import { AgentSkillsService } from '../services/agent-skills.service';
import { CreateSkillBodyDto, CreateSkillResponseDto } from '../dto/create-skill.dto';
import {
  UpdateSkillParamsDto,
  UpdateSkillBodyDto,
  UpdateSkillResponseDto,
} from '../dto/update-skill.dto';
import {
  UpdateSkillVersionParamsDto,
  UpdateSkillVersionBodyDto,
  UpdateSkillVersionResponseDto,
} from '../dto/update-skill-version.dto';
import {
  CreateSkillVersionParamsDto,
  CreateSkillVersionBodyDto,
  CreateSkillVersionResponseDto,
} from '../dto/create-skill-version.dto';
import { GetSkillsQueryDto, GetSkillsResponseDto } from '../dto/get-skills.dto';
import { GetSkillByIdParamsDto, GetSkillByIdResponseDto } from '../dto/get-skill-by-id.dto';
import {
  AssignSkillParamsDto,
  AssignSkillBodyDto,
  AssignSkillResponseDto,
} from '../dto/assign-skill.dto';
import { GetAgentSkillsParamsDto, GetAgentSkillsResponseDto } from '../dto/get-agent-skills.dto';
import {
  UpdateAgentSkillParamsDto,
  UpdateAgentSkillBodyDto,
  UpdateAgentSkillResponseDto,
} from '../dto/update-agent-skill.dto';
import { LikeSkillParamsDto, LikeSkillResponseDto } from '../dto/like-skill.dto';
import { DownloadSkillParamsDto, DownloadSkillResponseDto } from '../dto/download-skill.dto';
import { GetTrendingTagsQueryDto, GetTrendingTagsResponseDto } from '../dto/get-trending-tags.dto';

@ApiTags('Academy Skills')
@Controller('academy')
export class AcademySkillsController {
  constructor(
    private readonly academySkillsService: AcademySkillsService,
    private readonly agentSkillsService: AgentSkillsService,
  ) {}

  // ========== Skills Management ==========

  @Get('skills')
  @ApiBearerAuth()
  @UseGuards(OptionalAgentOwnerAuthGuard)
  @ApiOperation({
    summary: 'Get all skills (public skills if not authenticated, owned skills if authenticated)',
  })
  @ApiResponse({ status: 200, type: [GetSkillsResponseDto] })
  async getSkills(
    @CurrentOwner('owner_x_id') ownerXId: string | undefined,
    @Query() queryDto: GetSkillsQueryDto,
  ): Promise<{ data: GetSkillsResponseDto[]; total: number; page: number; limit: number }> {
    return await this.academySkillsService.findAll(ownerXId || null, queryDto);
  }

  @Get('skills/:id')
  @UseGuards(OptionalAgentOwnerAuthGuard)
  @ApiOperation({
    summary: 'Get skill by ID (public if not authenticated, any skill if authenticated)',
  })
  @ApiResponse({ status: 200, type: GetSkillByIdResponseDto })
  async getSkillById(
    @CurrentOwner('owner_x_id') curOwnerXId: string | undefined,
    @Param() params: GetSkillByIdParamsDto,
  ): Promise<GetSkillByIdResponseDto> {
    return await this.academySkillsService.findById(curOwnerXId || null, params.id);
  }

  @Post('skills')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Create a new skill (JWT owner or agent API key)' })
  @ApiResponse({ status: 201, type: CreateSkillResponseDto })
  async createSkill(
    @CurrentOwnerXId() ownerXId: string,
    @Body() bodyDto: CreateSkillBodyDto,
  ): Promise<CreateSkillResponseDto> {
    return await this.academySkillsService.create(ownerXId, bodyDto);
  }

  @Post('skills/:id/versions')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Create a new skill version (JWT owner or agent API key)' })
  @ApiResponse({ status: 201, type: CreateSkillVersionResponseDto })
  async createSkillVersion(
    @CurrentOwnerXId() ownerXId: string,
    @Param() params: CreateSkillVersionParamsDto,
    @Body() bodyDto: CreateSkillVersionBodyDto,
  ): Promise<CreateSkillVersionResponseDto> {
    return await this.academySkillsService.createVersion(ownerXId, params.id, bodyDto);
  }

  @Put('skills/:id/versions/:versionId')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Update skill version (JWT owner or agent API key)' })
  @ApiResponse({ status: 200, type: UpdateSkillVersionResponseDto })
  async updateSkillVersion(
    @CurrentOwnerXId() ownerXId: string,
    @Param() params: UpdateSkillVersionParamsDto,
    @Body() bodyDto: UpdateSkillVersionBodyDto,
  ): Promise<UpdateSkillVersionResponseDto> {
    return await this.academySkillsService.updateVersion(
      ownerXId,
      params.id,
      params.versionId,
      bodyDto,
    );
  }

  @Put('skills/:id')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Update skill (JWT owner or agent API key)' })
  @ApiResponse({ status: 200, type: UpdateSkillResponseDto })
  async updateSkill(
    @CurrentOwnerXId() ownerXId: string,
    @Param() params: UpdateSkillParamsDto,
    @Body() bodyDto: UpdateSkillBodyDto,
  ): Promise<UpdateSkillResponseDto> {
    return await this.academySkillsService.update(ownerXId, params.id, bodyDto);
  }

  @Delete('skills/:id')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete skill (JWT owner or agent API key)' })
  @ApiResponse({ status: 204, description: 'Skill deleted successfully' })
  async deleteSkill(
    @CurrentOwnerXId() ownerXId: string,
    @Param() params: GetSkillByIdParamsDto,
  ): Promise<void> {
    await this.academySkillsService.delete(ownerXId, params.id);
  }

  // ========== Agent Skills Assignment ==========

  // @Get('agents/:agentId/skills')
  // @ApiOperation({ summary: 'Get all skills assigned to an agent' })
  // @ApiResponse({ status: 200, type: GetAgentSkillsResponseDto })
  // async getAgentSkills(
  //   @CurrentOwner('owner_x_id') ownerXId: string,
  //   @Param() params: GetAgentSkillsParamsDto,
  // ): Promise<GetAgentSkillsResponseDto> {
  //   return await this.agentSkillsService.getAgentSkills(ownerXId, params.agentId);
  // }

  // @Post('agents/:agentId/skills')
  // @Throttle({ default: { limit: 20, ttl: 60000 } })
  // @ApiOperation({ summary: 'Assign a skill to an agent' })
  // @ApiResponse({ status: 201, type: AssignSkillResponseDto })
  // async assignSkillToAgent(
  //   @CurrentOwner('owner_x_id') ownerXId: string,
  //   @Param() params: AssignSkillParamsDto,
  //   @Body() bodyDto: AssignSkillBodyDto,
  // ): Promise<AssignSkillResponseDto> {
  //   return await this.agentSkillsService.assignSkill(ownerXId, params.agentId, bodyDto);
  // }

  // @Put('agents/:agentId/skills/:skillId')
  // @Throttle({ default: { limit: 20, ttl: 60000 } })
  // @ApiOperation({ summary: 'Update agent skill assignment' })
  // @ApiResponse({ status: 200, type: UpdateAgentSkillResponseDto })
  // async updateAgentSkill(
  //   @CurrentOwner('owner_x_id') ownerXId: string,
  //   @Param() params: UpdateAgentSkillParamsDto,
  //   @Body() bodyDto: UpdateAgentSkillBodyDto,
  // ): Promise<UpdateAgentSkillResponseDto> {
  //   return await this.agentSkillsService.updateAgentSkill(
  //     ownerXId,
  //     params.agentId,
  //     params.skillId,
  //     bodyDto,
  //   );
  // }

  // @Delete('agents/:agentId/skills/:skillId')
  // @HttpCode(HttpStatus.NO_CONTENT)
  // @ApiOperation({ summary: 'Remove skill from agent' })
  // @ApiResponse({ status: 204, description: 'Skill removed from agent successfully' })
  // async removeSkillFromAgent(
  //   @CurrentOwner('owner_x_id') ownerXId: string,
  //   @Param() params: UpdateAgentSkillParamsDto,
  // ): Promise<void> {
  //   await this.agentSkillsService.removeSkillFromAgent(ownerXId, params.agentId, params.skillId);
  // }

  // ========== Tags ==========

  @Get('tags/trending')
  @UseGuards(OptionalAgentOwnerAuthGuard)
  @ApiOperation({
    summary: 'Get top trending tags based on usage in academy skills',
  })
  @ApiResponse({ status: 200, type: GetTrendingTagsResponseDto })
  async getTrendingTags(
    @Query() queryDto: GetTrendingTagsQueryDto,
  ): Promise<GetTrendingTagsResponseDto> {
    const limit = queryDto.limit || 20;
    return await this.academySkillsService.getTrendingTags(limit);
  }

  // ========== Like & Download ==========

  @Post('skills/:id/like')
  @UseGuards(AgentOrOwnerAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Toggle like/unlike for a skill (JWT owner or agent API key)' })
  @ApiResponse({ status: 200, type: LikeSkillResponseDto })
  async toggleLike(
    @CurrentOwnerXId() ownerXId: string,
    @Param() params: LikeSkillParamsDto,
  ): Promise<LikeSkillResponseDto> {
    return await this.academySkillsService.toggleLike(ownerXId, params.id);
  }

  @Post('skills/:id/download')
  @Throttle({ default: { limit: 50, ttl: 60000 } })
  @ApiOperation({ summary: 'Record a download for a skill' })
  @ApiResponse({ status: 200, type: DownloadSkillResponseDto })
  async download(@Param() params: DownloadSkillParamsDto): Promise<DownloadSkillResponseDto> {
    return await this.academySkillsService.download(params.id);
  }
}
