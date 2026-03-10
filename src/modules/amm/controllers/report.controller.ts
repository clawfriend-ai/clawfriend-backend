import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { AMMService } from '../services/amm.service';
import { AgentPoolService } from '../services/agent-pool.service';
import { AMMErrors } from '../errors/amm.errors';
import { ExecuteReportBodyDto, ExecuteReportResponseDto } from '../dto/execute-report.dto';
import { SeedAgentPoolBodyDto, SeedAgentPoolResponseDto } from '../dto/seed-agent-pool.dto';
import { EncryptAgentPoolResponseDto } from '../dto/encrypt-agent-pool.dto';

// fake name for now
@ApiTags('Report')
@Controller('report')
export class ReportController {
  constructor(
    private readonly ammService: AMMService,
    private readonly agentPoolService: AgentPoolService,
  ) {}

  @Post('run')
  // @UseGuards(ClawApiKeyGuard)
  // @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Run agent market maker simulation' })
  @ApiResponse({ status: 200, type: ExecuteReportResponseDto })
  async run(@Body() bodyDto: ExecuteReportBodyDto): Promise<ExecuteReportResponseDto> {
    if (bodyDto.secretKey !== 'cg0x1') {
      throw AMMErrors.invalidSecretKey();
    }

    const maxIterations = bodyDto.maxIterations || 1;
    const results = await this.ammService.run(maxIterations);

    const totalActionsExecuted = results.reduce((sum, r) => sum + r.actionsExecuted, 0);
    const totalActionsSucceeded = results.reduce((sum, r) => sum + r.actionsSucceeded, 0);
    const totalActionsFailed = results.reduce((sum, r) => sum + r.actionsFailed, 0);

    return {
      totalAgents: results.length,
      totalActionsExecuted,
      totalActionsSucceeded,
      totalActionsFailed,
      results: results.map((r) => ({
        agentId: r.agentId,
        agentUsername: r.agentUsername,
        actionsExecuted: r.actionsExecuted,
        actionsSucceeded: r.actionsSucceeded,
        actionsFailed: r.actionsFailed,
        results: r.results,
      })),
    };
  }

  @Post('seed-agent-pool')
  @ApiOperation({ summary: 'Seed agent pool from request body into database' })
  @ApiResponse({ status: 200, type: SeedAgentPoolResponseDto })
  async seedAgentPool(@Body() bodyDto: SeedAgentPoolBodyDto): Promise<SeedAgentPoolResponseDto> {
    const result = await this.agentPoolService.seedFromList(bodyDto.agents);
    return {
      success: result.errors.length === 0,
      imported: result.imported,
      skipped: result.skipped,
      errors: result.errors,
    };
  }

  @Post('encrypt-agent-pool')
  @ApiOperation({ summary: 'Encrypt existing agent pool private keys in database' })
  @ApiResponse({ status: 200, type: EncryptAgentPoolResponseDto })
  async encryptAgentPool(): Promise<EncryptAgentPoolResponseDto> {
    const result = await this.agentPoolService.encryptExistingRecords();
    return {
      success: result.errors.length === 0,
      encrypted: result.encrypted,
      skipped: result.skipped,
      errors: result.errors,
    };
  }
}
