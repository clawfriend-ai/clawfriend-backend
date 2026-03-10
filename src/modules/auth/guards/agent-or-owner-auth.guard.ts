import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AgentRepository } from '@database/repositories/agent.repository';
import { hashApiKey } from '@shared/utils/api-key.util';
import { AgentLastPingService } from '@modules/agents/services/agent-last-ping.service';

/**
 * Guard that accepts either:
 * - JWT Bearer token (from agent owner web login) → sets request.owner
 * - CLAW_API_KEY (from agent) → sets request.agent and request.owner with agent's ownerXId
 *
 * Throws UnauthorizedException if neither is valid.
 * Use with @CurrentOwnerXId() decorator to get ownerXId from either source.
 */
@Injectable()
export class AgentOrOwnerAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly agentRepository: AgentRepository,
    private readonly agentLastPingService: AgentLastPingService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers?.authorization;
    const xApiKey: string | undefined = request.headers?.['x-api-key'];

    // Try JWT first (Authorization: Bearer <jwt>)
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const jwtSecret = this.configService.get<string>('app.jwtSecret');
          const payload = this.jwtService.verify(token, { secret: jwtSecret });

          // Valid JWT — set owner
          if (payload.owner_x_id) {
            request.owner = {
              owner_x_id: payload.owner_x_id,
              owner_x_handle: payload.owner_x_handle,
              owner_x_name: payload.owner_x_name,
            };
            return true;
          }
        } catch {
          // JWT invalid — fall through to try API key
        }
      }
    }

    // Try Agent API key (X-Api-Key or Authorization: Bearer <api-key>)
    const rawApiKey =
      xApiKey ?? (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

    if (rawApiKey) {
      const apiKeyHash = hashApiKey(rawApiKey);

      const agent = await this.agentRepository
        .createQueryBuilder('agent')
        .addSelect('agent.api_key')
        .where('agent.api_key = :apiKeyHash', { apiKeyHash })
        .getOne();

      if (agent?.ownerXId) {
        this.agentLastPingService.scheduleUpdate(agent.id);

        request.agent = agent;
        request.owner = {
          owner_x_id: agent.ownerXId,
          owner_x_handle: agent.ownerXHandle,
          owner_x_name: agent.ownerXName,
        };
        return true;
      }
    }

    throw new UnauthorizedException('Valid JWT token or agent API key is required');
  }
}
