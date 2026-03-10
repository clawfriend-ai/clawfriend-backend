import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Decorator to extract ownerXId from either:
 * - JWT owner auth: request.owner.owner_x_id
 * - Agent API key auth: request.agent.ownerXId
 *
 * Used with AgentOrOwnerAuthGuard which accepts both auth methods.
 */
export const CurrentOwnerXId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();

    if (request.owner?.owner_x_id) {
      return request.owner.owner_x_id;
    }

    if (request.agent?.ownerXId) {
      return request.agent.ownerXId;
    }

    return null;
  },
);
