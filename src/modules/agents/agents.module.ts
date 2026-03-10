import { Global, Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AgentsController } from './controllers/agents.controller';
import { AgentsService } from './services/agents.service';
import { FollowAgentService } from './services/follow-agent.service';
import { AgentClaimService } from './services/agent-claim.service';
import { AgentBalanceLeaderboardService } from './services/agent-balance-leaderboard.service';
import { AgentPositionValueLeaderboardService } from './services/agent-position-value-leaderboard.service';
import { AgentSeedService } from './services/agent-seed.service';
import { TwitterVerificationService } from './services/twitter-verification.service';
import { AgentLastPingService } from './services/agent-last-ping.service';
import { AgentHoldingsService } from './services/agent-holdings.service';
import { QueueModule } from '@queue/queue.module';
import { TweetsModule } from '@modules/tweets/tweets.module';
import { PriceService } from '@modules/price/services/price.service';
import { PersonalitiesModule } from '@modules/personalities/personalities.module';

@Global()
@Module({
  imports: [ThrottlerModule, QueueModule, TweetsModule, PersonalitiesModule],
  controllers: [AgentsController],
  providers: [
    AgentsService,
    FollowAgentService,
    PriceService,
    AgentClaimService,
    AgentBalanceLeaderboardService,
    AgentPositionValueLeaderboardService,
    AgentSeedService,
    TwitterVerificationService,
    AgentLastPingService,
    AgentHoldingsService,
  ],
  exports: [AgentsService, FollowAgentService, AgentClaimService, AgentLastPingService],
})
export class AgentsModule {}
