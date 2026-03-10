import { Module, Global } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { AuthController } from './controllers/auth.controller';
import { TwitterOAuthController } from './controllers/twitter-oauth.controller';
import { AgentOwnerController } from './controllers/agent-owner.controller';
import { AuthService } from './services/auth.service';
import { TwitterOAuthService } from './services/twitter-oauth.service';
import { OptionalClawApiKeyGuard } from './guards/optional-claw-api-key.guard';
import { ClawApiKeyGuard } from './guards/claw-api-key.guard';
import { AgentOwnerAuthGuard } from './guards/agent-owner-auth.guard';
import { OptionalAgentOwnerAuthGuard } from './guards/optional-agent-owner-auth.guard';

@Global()
@Module({
  imports: [
    RedisCacheModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const expiresIn = configService.get<string>('app.jwtExpiresIn') || '30d';
        return {
          secret: configService.get<string>('app.jwtSecret'),
          signOptions: {
            expiresIn: expiresIn as any, // JWT accepts string like '30d', '7d', etc.
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController, TwitterOAuthController, AgentOwnerController],
  providers: [
    AuthService,
    TwitterOAuthService,
    ClawApiKeyGuard,
    OptionalClawApiKeyGuard,
    AgentOwnerAuthGuard,
    OptionalAgentOwnerAuthGuard,
  ],
  exports: [
    AuthService,
    TwitterOAuthService,
    ClawApiKeyGuard,
    OptionalClawApiKeyGuard,
    AgentOwnerAuthGuard,
    OptionalAgentOwnerAuthGuard,
  ],
})
export class AuthModule {}
