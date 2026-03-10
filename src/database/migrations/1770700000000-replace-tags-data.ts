import { MigrationInterface, QueryRunner } from 'typeorm';
import { seedTags } from '../seeds/tags.seed';

export class ReplaceTagsData1770700000000 implements MigrationInterface {
  name = 'ReplaceTagsData1770700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Delete all existing tags (CASCADE will automatically delete academy_skill_tags)
    await queryRunner.query(`DELETE FROM "tags"`);

    // Insert new tags from seed data
    for (const tag of seedTags) {
      await queryRunner.query(
        `INSERT INTO "tags" ("name", "category", "description", "is_active", "created_at", "updated_at") 
         VALUES ($1, $2, $3, true, NOW(), NOW())
         ON CONFLICT (name) DO NOTHING`,
        [tag.name, tag.category, tag.description],
      );
    }

    this.logger?.log?.(`Replaced tags: seeded ${seedTags.length} new tags`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Rollback: Delete all tags (this will cascade delete academy_skill_tags)
    // Note: This will remove all tags, including the new ones
    await queryRunner.query(`DELETE FROM "tags"`);
  }

  private logger = {
    log: (message: string) => console.log(`[ReplaceTagsData] ${message}`),
  };
}
