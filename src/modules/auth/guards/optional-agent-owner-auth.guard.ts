import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

/**
 * Optional guard that authenticates agent owners using JWT token from Authorization header.
 * Unlike AgentOwnerAuthGuard, this guard does NOT throw errors:
 * - If no token is provided → request continues with owner = null
 * - If token is invalid/expired → request continues with owner = null
 * - If token is valid → request continues with owner = { owner_x_id, owner_x_handle, owner_x_name }
 */
@Injectable()
export class OptionalAgentOwnerAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);

    if (!token) {
      request.owner = null;
      return true;
    }

    try {
      const jwtSecret = this.configService.get<string>('app.jwtSecret');
      const payload = this.jwtService.verify(token, { secret: jwtSecret });

      request.owner = {
        owner_x_id: payload.owner_x_id,
        owner_x_handle: payload.owner_x_handle,
        owner_x_name: payload.owner_x_name,
      };

      return true;
    } catch {
      request.owner = null;
      return true;
    }
  }

  /**
   * Extract JWT token from Authorization header
   * @param request - HTTP request
   * @returns JWT token or null
   */
  private extractToken(request: any): string | null {
    const authHeader = request.headers['authorization'];
    if (!authHeader) {
      return null;
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }

    return parts[1];
  }
}
