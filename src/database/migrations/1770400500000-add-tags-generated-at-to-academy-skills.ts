import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTagsGeneratedAtToAcademySkills1770400500000 implements MigrationInterface {
  name = 'AddTagsGeneratedAtToAcademySkills1770400500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add tags_generated_at column to academy_skills table
    await queryRunner.query(`
      ALTER TABLE "academy_skills" 
      ADD COLUMN "tags_generated_at" timestamptz
    `);

    // Create index for tags_generated_at to optimize queries
    await queryRunner.query(`
      CREATE INDEX "idx_academy_skills_tags_generated_at" 
      ON "academy_skills"("tags_generated_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skills_tags_generated_at"`);
    await queryRunner.query(`ALTER TABLE "academy_skills" DROP COLUMN "tags_generated_at"`);
  }
}
