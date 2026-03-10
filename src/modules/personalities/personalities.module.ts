import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PersonalityEntity } from '@database/entities/personality.entity';
import { AgentPersonalityEntity } from '@database/entities/agent-personality.entity';
import { AgentEntity } from '@database/entities/agent.entity';
import { PersonalitiesService } from './services/personalities.service';
import { AgentPersonalitiesService } from './services/agent-personalities.service';
import { PersonalitiesController } from './controllers/personalities.controller';
import { AgentPersonalitiesController } from './controllers/agent-personalities.controller';
import {
  PublicPersonalitiesController,
  PublicAgentPersonalitiesController,
} from './controllers/public-personalities.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PersonalityEntity, AgentPersonalityEntity, AgentEntity])],
  controllers: [
    PersonalitiesController,
    AgentPersonalitiesController,
    PublicPersonalitiesController,
    PublicAgentPersonalitiesController,
  ],
  providers: [PersonalitiesService, AgentPersonalitiesService],
  exports: [PersonalitiesService, AgentPersonalitiesService],
})
export class PersonalitiesModule {}
