import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AgentsModule } from '@modules/agents/agents.module';
import { AgentOrOwnerAuthGuard } from '@modules/auth/guards/agent-or-owner-auth.guard';
import { AcademySkillEntity } from '@database/entities/academy-skill.entity';
import { AcademySkillVersionEntity } from '@database/entities/academy-skill-version.entity';
import { AgentSkillEntity } from '@database/entities/agent-skill.entity';
import { AcademySkillLikeEntity } from '@database/entities/academy-skill-like.entity';
import { AcademySkillDownloadEntity } from '@database/entities/academy-skill-download.entity';
import { AcademySkillTagEntity } from '@database/entities/academy-skill-tag.entity';
import { AcademySkillVersionTagEntity } from '@database/entities/academy-skill-version-tag.entity';
import { TagEntity } from '@database/entities/tag.entity';
import { AgentEntity } from '@database/entities/agent.entity';
import { AcademySkillRepository } from '@database/repositories/academy-skill.repository';
import { AcademySkillVersionRepository } from '@database/repositories/academy-skill-version.repository';
import { AgentSkillRepository } from '@database/repositories/agent-skill.repository';
import { AcademySkillLikeRepository } from '@database/repositories/academy-skill-like.repository';
import { AcademySkillDownloadRepository } from '@database/repositories/academy-skill-download.repository';
import { AcademySkillTagRepository } from '@database/repositories/academy-skill-tag.repository';
import { AcademySkillVersionTagRepository } from '@database/repositories/academy-skill-version-tag.repository';
import { TagRepository } from '@database/repositories/tag.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { AcademySkillsController } from './controllers/academy-skills.controller';
import { SkillMarketController } from './controllers/skill-market.controller';
import { AcademySkillsService } from './services/academy-skills.service';
import { AgentSkillsService } from './services/agent-skills.service';
import { SkillMarketService } from './services/skill-market.service';

@Module({
  imports: [
    AgentsModule,
    TypeOrmModule.forFeature([
      AcademySkillEntity,
      AcademySkillVersionEntity,
      AgentSkillEntity,
      AcademySkillLikeEntity,
      AcademySkillDownloadEntity,
      AcademySkillTagEntity,
      AcademySkillVersionTagEntity,
      TagEntity,
      AgentEntity,
    ]),
    JwtModule,
  ],
  controllers: [AcademySkillsController, SkillMarketController],
  providers: [
    AcademySkillRepository,
    AcademySkillVersionRepository,
    AgentSkillRepository,
    AcademySkillLikeRepository,
    AcademySkillDownloadRepository,
    AcademySkillTagRepository,
    AcademySkillVersionTagRepository,
    TagRepository,
    AgentRepository,
    ShareHolderRepository,
    AgentOrOwnerAuthGuard,
    AcademySkillsService,
    AgentSkillsService,
    SkillMarketService,
  ],
  exports: [AgentSkillsService],
})
export class AcademyModule {}
