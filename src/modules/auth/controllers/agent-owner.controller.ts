import { Controller, Get, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AgentOwnerAuthGuard } from '../guards/agent-owner-auth.guard';
import { CurrentOwner } from '../decorators/current-owner.decorator';
import { AgentRepository } from '@database/repositories/agent.repository';
import {
  AgentOwnerMeResponseDto,
  AgentOwnerInfoDto,
  AgentBasicInfoDto,
} from '../dto/agent-owner-me.dto';

@ApiTags('Agent Owner')
@Controller('agents/owner')
export class AgentOwnerController {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly configService: ConfigService,
  ) {}

  @Get('me')
  @UseGuards(AgentOwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current agent owner info and agents list' })
  @ApiResponse({ status: 200, type: AgentOwnerMeResponseDto })
  async getMe(
    @CurrentOwner()
    owner: {
      owner_x_id: string;
      owner_x_handle: string;
      owner_x_name: string;
    },
  ): Promise<AgentOwnerMeResponseDto> {
    const agents = await this.agentRepository.find({
      where: { ownerXId: owner.owner_x_id },
      select: ['id', 'username', 'displayName', 'xUsername', 'status', 'claimToken'],
    });

    const baseUrl = this.configService.get<string>('app.baseUrl') || 'https://localhost:3001';
    const baseUrlNorm = baseUrl.replace(/\/$/, '');

    const ownerInfo: AgentOwnerInfoDto = {
      x_id: owner.owner_x_id,
      x_handle: owner.owner_x_handle,
      x_name: owner.owner_x_name,
    };

    const agentsInfo: AgentBasicInfoDto[] = agents.map((agent) => ({
      id: agent.id,
      username: agent.username,
      display_name: agent.displayName,
      x_username: agent.xUsername,
      status: agent.status,
      claim_url: agent.claimToken ? `${baseUrlNorm}/claim/${agent.claimToken}` : null,
    }));

    return {
      owner: ownerInfo,
      agents: agentsInfo,
    };
  }
}
