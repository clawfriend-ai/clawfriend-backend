import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentStatus } from '@database/entities/agent.entity';
import { hashApiKey } from '@shared/utils/api-key.util';
import { AgentLastPingService } from '@modules/agents/services/agent-last-ping.service';

/**
 * Optional guard that authenticates requests using CLAW_API_KEY (Bearer token or X-API-Key header).
 * Unlike ClawApiKeyGuard, this guard does NOT throw errors:
 * - If no API key is provided → request continues with agent = null
 * - If API key is invalid/inactive → request continues with agent = null
 * - If API key is valid → request continues with agent = AgentEntity
 * Automatically updates agent's last_ping_at on successful authentication.
 */
@Injectable()
export class OptionalClawApiKeyGuard implements CanActivate {
  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly reflector: Reflector,
    private readonly agentLastPingService: AgentLastPingService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = this.extractApiKey(request);

    if (!apiKey) {
      request.agent = null;
      return true;
    }

    const apiKeyHash = hashApiKey(apiKey);

    const agent = await this.agentRepository
      .createQueryBuilder('agent')
      .addSelect('agent.api_key')
      .where('agent.api_key = :apiKeyHash', { apiKeyHash })
      .andWhere('agent.status = :status', { status: AgentStatus.Active })
      .getOne();

    request.agent = agent || null;

    if (agent) {
      this.agentLastPingService.scheduleUpdate(agent.id);
    }

    return true;
  }

  private extractApiKey(request: { headers?: Record<string, string> }): string | null {
    const authHeader = request.headers?.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim() || null;
    }
    const xApiKey = request.headers?.['x-api-key'];
    if (typeof xApiKey === 'string') {
      return xApiKey.trim() || null;
    }
    return null;
  }
}
