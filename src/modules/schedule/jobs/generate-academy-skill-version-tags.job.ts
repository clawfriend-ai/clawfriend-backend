import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IsNull } from 'typeorm';
import { AcademySkillVersionRepository } from '@database/repositories/academy-skill-version.repository';
import { TagRepository } from '@database/repositories/tag.repository';
import { AcademySkillVersionTagRepository } from '@database/repositories/academy-skill-version-tag.repository';
import { OpenaiService } from '@modules/ai/services/openai.service';

@Injectable()
export class GenerateAcademySkillVersionTagsJob {
  private readonly logger = new Logger(GenerateAcademySkillVersionTagsJob.name);
  private isRunning = false;

  constructor(
    private readonly academySkillVersionRepository: AcademySkillVersionRepository,
    private readonly tagRepository: TagRepository,
    private readonly academySkillVersionTagRepository: AcademySkillVersionTagRepository,
    private readonly openaiService: OpenaiService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'generate-academy-skill-version-tags',
  })
  async handleGenerateAcademySkillVersionTags() {
    if (this.isRunning) {
      this.logger.warn('Generate academy skill version tags job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled generate academy skill version tags job');

    try {
      await this.processUntaggedVersions();
      this.logger.log('Generate academy skill version tags job completed successfully');
    } catch (error) {
      this.logger.error(
        `Generate academy skill version tags job failed: ${error.message}`,
        error.stack,
      );
    } finally {
      this.isRunning = false;
    }
  }

  private async processUntaggedVersions(): Promise<void> {
    const batchSize = 20;

    // 1. Query untagged versions
    const versions = await this.academySkillVersionRepository.find({
      where: {
        tagsGeneratedAt: IsNull(),
      },
      take: batchSize,
      order: { created_at: 'ASC' },
      select: ['id', 'name', 'content', 'description'],
    });

    if (versions.length === 0) {
      this.logger.log('No untagged academy skill versions found');
      return;
    }

    this.logger.log(`Found ${versions.length} untagged academy skill versions`);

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

    // 3. Process in smaller batches (10 versions at a time)
    let processed = 0;
    let failed = 0;

    const processBatchSize = 10;
    for (let i = 0; i < versions.length; i += processBatchSize) {
      const batch = versions.slice(i, i + processBatchSize);

      this.logger.log(
        `Processing batch ${Math.floor(i / processBatchSize) + 1}/${Math.ceil(versions.length / processBatchSize)} (${batch.length} versions)`,
      );

      const batchPromises = batch.map(async (version) => {
        try {
          // Generate tags with AI
          const result = await this.openaiService.generateTagsForContent(
            version.content,
            availableTags,
          );

          if (result.tags.length === 0) {
            this.logger.warn(`No tags generated for version ${version.id} (${version.name})`);
            // Still mark as processed to avoid retry
            await this.academySkillVersionRepository.update(
              { id: version.id },
              { tagsGeneratedAt: new Date() },
            );
            return { success: true, version, tagCount: 0 };
          }

          // Save tags to junction table
          const now = new Date();
          await this.academySkillVersionTagRepository.save(
            result.tags.map((t) => ({
              versionId: version.id,
              tagId: t.tagId,
              confidenceScore: t.confidence,
            })),
          );

          // Mark as processed
          await this.academySkillVersionRepository.update(
            { id: version.id },
            { tagsGeneratedAt: now },
          );

          this.logger.log(
            `Generated ${result.tags.length} tags for version ${version.id} (${version.name})`,
          );
          return { success: true, version, tagCount: result.tags.length };
        } catch (error) {
          this.logger.error(
            `Failed to generate tags for version ${version.id}: ${error.message}`,
            error.stack,
          );
          return { success: false, version, error };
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
      if (i + processBatchSize < versions.length) {
        this.logger.log('Waiting 2 seconds before next batch...');
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    this.logger.log(
      `Generate academy skill version tags job completed: ${processed} processed, ${failed} failed`,
    );
  }
}
