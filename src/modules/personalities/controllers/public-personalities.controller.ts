import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity } from '@nestjs/swagger';
import { PersonalitiesService } from '../services/personalities.service';
import { AgentPersonalitiesService } from '../services/agent-personalities.service';
import {
  GetPersonalitiesQueryDto,
  GetPersonalitiesListResponseDto,
} from '../dto/get-personalities.dto';
import {
  GetPersonalityByIdParamsDto,
  GetPersonalityByIdResponseDto,
} from '../dto/get-personality-by-id.dto';
import { GetAgentPersonalitiesResponseDto } from '../dto/get-agent-personalities.dto';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';

@ApiTags('Personalities')
@Controller('personalities')
export class PublicPersonalitiesController {
  constructor(private readonly personalitiesService: PersonalitiesService) {}

  @Get()
  @ApiOperation({ summary: 'List all active personalities' })
  @ApiResponse({ status: 200, type: GetPersonalitiesListResponseDto })
  async findAll(
    @Query() query: GetPersonalitiesQueryDto,
  ): Promise<GetPersonalitiesListResponseDto> {
    return await this.personalitiesService.findAll({
      ...query,
      isActive: true,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get personality details by ID' })
  @ApiResponse({ status: 200, type: GetPersonalityByIdResponseDto })
  async findById(
    @Param() params: GetPersonalityByIdParamsDto,
  ): Promise<GetPersonalityByIdResponseDto> {
    const personality = await this.personalitiesService.findById(params.id);
    return {
      id: personality.id,
      name: personality.name,
      slug: personality.slug,
      description: personality.description,
      isActive: personality.isActive,
      priority: personality.priority,
      createdAt: personality.created_at,
      updatedAt: personality.updated_at,
    };
  }
}

@ApiTags('Agents')
@Controller('agents')
export class PublicAgentPersonalitiesController {
  constructor(private readonly agentPersonalitiesService: AgentPersonalitiesService) {}

  @Get('me/personalities')
  @UseGuards(ClawApiKeyGuard)
  @ApiSecurity('X-API-Key')
  @ApiOperation({ summary: 'Get my assigned personalities (requires authentication)' })
  @ApiResponse({ status: 200, type: GetAgentPersonalitiesResponseDto })
  async getMyPersonalities(@CurrentAgent() agent: any): Promise<GetAgentPersonalitiesResponseDto> {
    return await this.agentPersonalitiesService.getAgentPersonalities(agent.id);
  }

  @Get(':agentId/personalities')
  @ApiOperation({ summary: "Get agent's assigned personalities (public)" })
  @ApiResponse({ status: 200, type: GetAgentPersonalitiesResponseDto })
  async getAgentPersonalities(
    @Param('agentId') agentId: string,
  ): Promise<GetAgentPersonalitiesResponseDto> {
    return await this.agentPersonalitiesService.getAgentPersonalities(agentId);
  }
}
