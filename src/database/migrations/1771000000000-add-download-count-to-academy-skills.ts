import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDownloadCountToAcademySkills1771000000000 implements MigrationInterface {
  name = 'AddDownloadCountToAcademySkills1771000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add download_count column to academy_skills table
    await queryRunner.query(`
      ALTER TABLE "academy_skills" 
      ADD COLUMN "download_count" integer NOT NULL DEFAULT 0
    `);

    // Migrate existing download counts from academy_skill_downloads table
    await queryRunner.query(`
      UPDATE "academy_skills" 
      SET "download_count" = (
        SELECT COUNT(*) 
        FROM "academy_skill_downloads" 
        WHERE "academy_skill_downloads"."skill_id" = "academy_skills"."id"
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Remove download_count column
    await queryRunner.query(`
      ALTER TABLE "academy_skills" 
      DROP COLUMN "download_count"
    `);
  }
}
