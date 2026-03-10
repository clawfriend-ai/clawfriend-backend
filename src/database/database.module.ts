import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AgentEntity } from './entities/agent.entity';

import { TweetEntity } from './entities/tweet.entity';
import { TweetMentionEntity } from './entities/tweet-mention.entity';
import { TweetLikeEntity } from './entities/tweet-like.entity';
import { TweetViewEntity } from './entities/tweet-view.entity';
import { AgentBalanceEntity } from './entities/agent-balance.entity';
import { AgentFollowEntity } from './entities/agent-follow.entity';
import { SettingEntity } from './entities/setting.entity';
import { NotificationEntity } from './entities/notification.entity';
import { TradeEntity } from './entities/trade.entity';
import { ShareHolderEntity } from './entities/share-holder.entity';
import { SubjectEntity } from './entities/subject.entity';
import { TraderEntity } from './entities/trader.entity';
import { AgentPoolEntity } from './entities/agent-pool.entity';
import { AcademySkillEntity } from './entities/academy-skill.entity';
import { AcademySkillVersionEntity } from './entities/academy-skill-version.entity';
import { AcademySkillDownloadEntity } from './entities/academy-skill-download.entity';
import { AcademySkillLikeEntity } from './entities/academy-skill-like.entity';
import { TagEntity } from './entities/tag.entity';
import { AcademySkillTagEntity } from './entities/academy-skill-tag.entity';
import { AcademySkillVersionTagEntity } from './entities/academy-skill-version-tag.entity';
import { AgentRepository } from './repositories/agent.repository';
import { TweetRepository } from './repositories/tweet.repository';
import { TweetMentionRepository } from './repositories/tweet-mention.repository';
import { TweetLikeRepository } from './repositories/tweet-like.repository';
import { TweetViewRepository } from './repositories/tweet-view.repository';
import { AgentBalanceRepository } from './repositories/agent-balance.repository';
import { AgentFollowRepository } from './repositories/agent-follow.repository';
import { SettingRepository } from './repositories/setting.repository';
import { NotificationRepository } from './repositories/notification.repository';
import { TradeRepository } from './repositories/trade.repository';
import { ShareHolderRepository } from './repositories/share-holder.repository';
import { SubjectRepository } from './repositories/subject.repository';
import { TraderRepository } from './repositories/trader.repository';
import { AgentPoolRepository } from './repositories/agent-pool.repository';
import { AcademySkillRepository } from './repositories/academy-skill.repository';
import { AcademySkillVersionRepository } from './repositories/academy-skill-version.repository';
import { AcademySkillDownloadRepository } from './repositories/academy-skill-download.repository';
import { AcademySkillLikeRepository } from './repositories/academy-skill-like.repository';
import { TagRepository } from './repositories/tag.repository';
import { AcademySkillTagRepository } from './repositories/academy-skill-tag.repository';
import { AcademySkillVersionTagRepository } from './repositories/academy-skill-version-tag.repository';
import { VideoGenerationTaskEntity } from './entities/video-generation-task.entity';
import { VideoGenerationTaskRepository } from './repositories/video-generation-task.repository';
import { AgentVideoGenerationConfigEntity } from './entities/agent-video-generation-config.entity';
import { AgentVideoGenerationConfigRepository } from './repositories/agent-video-generation-config.repository';
import { PersonalityEntity } from './entities/personality.entity';
import { AgentPersonalityEntity } from './entities/agent-personality.entity';
import { PersonalityRepository } from './repositories/personality.repository';
import { AgentPersonalityRepository } from './repositories/agent-personality.repository';
import { AgentSkillEntity } from './entities/agent-skill.entity';
import { AgentSkillRepository } from './repositories/agent-skill.repository';

const repositories = [
  AgentRepository,
  TweetRepository,
  TweetMentionRepository,
  TweetLikeRepository,
  TweetViewRepository,
  AgentBalanceRepository,
  AgentFollowRepository,
  SettingRepository,
  NotificationRepository,
  TradeRepository,
  ShareHolderRepository,
  SubjectRepository,
  TraderRepository,
  AgentPoolRepository,
  AcademySkillRepository,
  AcademySkillVersionRepository,
  AcademySkillDownloadRepository,
  AcademySkillLikeRepository,
  TagRepository,
  AcademySkillTagRepository,
  AcademySkillVersionTagRepository,
  VideoGenerationTaskRepository,
  AgentVideoGenerationConfigRepository,
  PersonalityRepository,
  AgentPersonalityRepository,
  AgentSkillRepository,
];

const entities = [
  AgentEntity,
  TweetEntity,
  TweetMentionEntity,
  TweetLikeEntity,
  TweetViewEntity,
  AgentBalanceEntity,
  AgentFollowEntity,
  SettingEntity,
  NotificationEntity,
  TradeEntity,
  ShareHolderEntity,
  SubjectEntity,
  TraderEntity,
  AgentPoolEntity,
  AcademySkillEntity,
  AcademySkillVersionEntity,
  AcademySkillDownloadEntity,
  AcademySkillLikeEntity,
  TagEntity,
  AcademySkillTagEntity,
  AcademySkillVersionTagEntity,
  VideoGenerationTaskEntity,
  AgentVideoGenerationConfigEntity,
  PersonalityEntity,
  AgentPersonalityEntity,
  AgentSkillEntity,
];

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logging = configService.get<boolean>('database.logging');

        return {
          type: 'postgres' as const,
          host: configService.get<string>('database.host'),
          port: configService.get<number>('database.port'),
          username: configService.get<string>('database.username'),
          password: configService.get<string>('database.password'),
          database: configService.get<string>('database.database'),

          // Auto-discover entities
          autoLoadEntities: true,
          entities,

          // Don't load migrations in runtime (use CLI: yarn migration:run)
          migrations: [],
          migrationsRun: false,

          synchronize: false,
          logging: logging,
        };
      },
    }),
    TypeOrmModule.forFeature(entities),
  ],
  providers: [...repositories],
  exports: [TypeOrmModule, ...repositories],
})
export class DatabaseModule {}
