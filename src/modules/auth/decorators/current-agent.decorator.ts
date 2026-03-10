import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Custom decorator to extract current agent from request
 * Usage: @CurrentAgent() agent: { id: string, username: string }
 */
export const CurrentAgent = createParamDecorator((data: string, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const agent = request.agent;

  return data ? agent?.[data] : agent;
});
