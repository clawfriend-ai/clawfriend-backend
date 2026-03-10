import { Controller, Get, Param, Res, HttpStatus, UseGuards, Query, Logger } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SkillMarketService } from '../services/skill-market.service';
import { SkillType } from '@shared/constants/skill-type.enum';
import { AcademyErrors } from '../errors/academy.errors';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';

@ApiTags('Skill Market')
@Controller('skill-market')
@UseGuards(ClawApiKeyGuard)
export class SkillMarketController {
  private readonly logger = new Logger(SkillMarketController.name);

  constructor(private readonly skillMarketService: SkillMarketService) {}

  @Get(':skillId/SKILL.md')
  @ApiOperation({ summary: 'Get SKILL.md content by skill academy ID' })
  @ApiParam({ name: 'skillId', description: 'Academy skill ID' })
  @ApiResponse({ status: 200, description: 'Markdown content of the skill' })
  async getSkillContent(
    @Param('skillId') skillId: string,
    @CurrentAgent() agent: AgentEntity,
    @Res() res: Response,
    @Query('v') versionNumber?: string,
  ): Promise<void> {
    const skill = await this.skillMarketService.findById(skillId, agent, versionNumber);

    // Check if type is 'skill'
    if (skill.type !== SkillType.Skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    void this.skillMarketService.incrementDownload(skillId, agent).catch((error) => {
      this.logger.error('Error recording download:', error);
    });

    // Send markdown response - bypass TransformInterceptor
    res.status(HttpStatus.OK).contentType('text/markdown; charset=utf-8').send(skill.content);
  }

  @Get(':skillId/WORKFLOW.md')
  @ApiOperation({ summary: 'Get WORKFLOW.md content by skill academy ID' })
  @ApiParam({ name: 'skillId', description: 'Academy skill ID' })
  @ApiResponse({ status: 200, description: 'Markdown content of the workflow' })
  async getWorkflowContent(
    @Param('skillId') skillId: string,
    @CurrentAgent() agent: AgentEntity,
    @Res() res: Response,
    @Query('v') versionNumber?: string,
  ): Promise<void> {
    const skill = await this.skillMarketService.findById(skillId, agent, versionNumber);

    // Check if type is 'workflow'
    if (skill.type !== SkillType.Workflow) {
      throw AcademyErrors.workflowNotFound(skillId);
    }

    void this.skillMarketService.incrementDownload(skillId, agent).catch((error) => {
      this.logger.error('Error recording download:', error);
    });

    // Send markdown response - bypass TransformInterceptor
    res.status(HttpStatus.OK).contentType('text/markdown; charset=utf-8').send(skill.content);
  }
}
