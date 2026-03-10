import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IsNull } from 'typeorm';
import { AcademySkillRepository } from '@database/repositories/academy-skill.repository';
import { TagRepository } from '@database/repositories/tag.repository';
import { AcademySkillTagRepository } from '@database/repositories/academy-skill-tag.repository';
import { OpenaiService } from '@modules/ai/services/openai.service';

@Injectable()
export class GenerateAcademySkillTagsJob {
  private readonly logger = new Logger(GenerateAcademySkillTagsJob.name);
  private isRunning = false;

  constructor(
    private readonly academySkillRepository: AcademySkillRepository,
    private readonly tagRepository: TagRepository,
    private readonly academySkillTagRepository: AcademySkillTagRepository,
    private readonly openaiService: OpenaiService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'generate-academy-skill-tags',
  })
  async handleGenerateAcademySkillTags() {
    if (this.isRunning) {
      this.logger.warn('Generate academy skill tags job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled generate academy skill tags job');

    try {
      await this.processUntaggedSkills();
      this.logger.log('Generate academy skill tags job completed successfully');
    } catch (error) {
      this.logger.error(`Generate academy skill tags job failed: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  private async processUntaggedSkills(): Promise<void> {
    const batchSize = 20;

    // 1. Query untagged skills
    const skills = await this.academySkillRepository.find({
      where: {
        tagsGeneratedAt: IsNull(),
        isActive: true,
      },
      take: batchSize,
      order: { created_at: 'ASC' },
      select: ['id', 'name', 'content', 'description'],
    });

    if (skills.length === 0) {
      this.logger.log('No untagged academy skills found');
      return;
    }

    this.logger.log(`Found ${skills.length} untagged academy skills`);

    // 2. Load available tags once
    const availableTags = await this.tagRepository.find({
      where: { isActive: true },
      select: ['id', 'name', 'category', 'description'],
    });

    if (availableTags.length === 0) {
      this.logger.warn('No active tags found in database');
      return;
    }

    this.logger.log(`Loaded ${availableTags.length} available tags`);

    // 3. Process in smaller batches (10 skills at a time)
    let processed = 0;
    let failed = 0;

    const processBatchSize = 10;
    for (let i = 0; i < skills.length; i += processBatchSize) {
      const batch = skills.slice(i, i + processBatchSize);

      this.logger.log(
        `Processing batch ${Math.floor(i / processBatchSize) + 1}/${Math.ceil(skills.length / processBatchSize)} (${batch.length} skills)`,
      );

      const batchPromises = batch.map(async (skill) => {
        try {
          // Generate tags with AI
          const result = await this.openaiService.generateTagsForContent(
            skill.content,
            availableTags,
          );

          if (result.tags.length === 0) {
            this.logger.warn(`No tags generated for skill ${skill.id} (${skill.name})`);
            // Still mark as processed to avoid retry
            await this.academySkillRepository.update(
              { id: skill.id },
              { tagsGeneratedAt: new Date() },
            );
            return { success: true, skill, tagCount: 0 };
          }

          // Save tags to junction table
          const now = new Date();
          await this.academySkillTagRepository.save(
            result.tags.map((t) => ({
              academySkillId: skill.id,
              tagId: t.tagId,
              confidenceScore: t.confidence,
            })),
          );

          // Mark as processed
          await this.academySkillRepository.update({ id: skill.id }, { tagsGeneratedAt: now });

          this.logger.log(
            `Generated ${result.tags.length} tags for skill ${skill.id} (${skill.name})`,
          );
          return { success: true, skill, tagCount: result.tags.length };
        } catch (error) {
          this.logger.error(
            `Failed to generate tags for skill ${skill.id}: ${error.message}`,
            error.stack,
          );
          return { success: false, skill, error };
        }
      });

      const results = await Promise.all(batchPromises);

      // Count results
      results.forEach((result) => {
        if (result.success) {
          processed++;
        } else {
          failed++;
        }
      });

      // Rate limiting between batches
      if (i + processBatchSize < skills.length) {
        this.logger.log('Waiting 2 seconds before next batch...');
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    this.logger.log(
      `Generate academy skill tags job completed: ${processed} processed, ${failed} failed`,
    );
  }
}
