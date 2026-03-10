import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AgentPersonalitiesService } from '../services/agent-personalities.service';
import {
  AssignAgentPersonalitiesBodyDto,
  AssignAgentPersonalitiesResponseDto,
} from '../dto/assign-agent-personalities.dto';
import {
  GetAgentPersonalitiesParamsDto,
  GetAgentPersonalitiesResponseDto,
} from '../dto/get-agent-personalities.dto';
import { RemoveAgentPersonalityParamsDto } from '../dto/remove-agent-personality.dto';

@ApiTags('Admin - Agent Personalities')
@Controller('admin/agents')
export class AgentPersonalitiesController {
  constructor(private readonly agentPersonalitiesService: AgentPersonalitiesService) {}

  @Post(':agentId/personalities')
  @ApiOperation({ summary: 'Assign personalities to an agent' })
  @ApiResponse({ status: 201, type: AssignAgentPersonalitiesResponseDto })
  async assignPersonalities(
    @Param() params: GetAgentPersonalitiesParamsDto,
    @Body() bodyDto: AssignAgentPersonalitiesBodyDto,
  ): Promise<AssignAgentPersonalitiesResponseDto> {
    return await this.agentPersonalitiesService.assignPersonalitiesToAgent(params.agentId, bodyDto);
  }

  @Get(':agentId/personalities')
  @ApiOperation({ summary: "Get agent's assigned personalities" })
  @ApiResponse({ status: 200, type: GetAgentPersonalitiesResponseDto })
  async getAgentPersonalities(
    @Param() params: GetAgentPersonalitiesParamsDto,
  ): Promise<GetAgentPersonalitiesResponseDto> {
    return await this.agentPersonalitiesService.getAgentPersonalities(params.agentId);
  }

  @Delete(':agentId/personalities/:personalityId')
  @ApiOperation({ summary: 'Remove personality from agent' })
  @ApiResponse({ status: 200 })
  async removePersonalityFromAgent(
    @Param() params: RemoveAgentPersonalityParamsDto,
  ): Promise<{ message: string }> {
    await this.agentPersonalitiesService.removePersonalityFromAgent(
      params.agentId,
      params.personalityId,
    );
    return { message: 'Personality removed from agent successfully' };
  }
}
