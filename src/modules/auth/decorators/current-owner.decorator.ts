import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Custom decorator to extract current agent owner from request
 * Usage: @CurrentOwner() owner: { owner_x_id: string, owner_x_handle: string, owner_x_name: string }
 */
export const CurrentOwner = createParamDecorator((data: string, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const owner = request.owner;

  return data ? owner?.[data] : owner;
});
