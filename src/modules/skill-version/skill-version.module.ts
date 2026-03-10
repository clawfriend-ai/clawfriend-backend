import { Module } from '@nestjs/common';
import { SkillVersionController } from './controllers/skill-version.controller';
import { SkillVersionService } from './services/skill-version.service';

@Module({
  controllers: [SkillVersionController],
  providers: [SkillVersionService],
  exports: [SkillVersionService],
})
export class SkillVersionModule {}
