import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAcademySkillTagsTable1770400400000 implements MigrationInterface {
  name = 'CreateAcademySkillTagsTable1770400400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create academy_skill_tags junction table
    await queryRunner.query(`
      CREATE TABLE "academy_skill_tags" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "academy_skill_id" uuid NOT NULL,
        "tag_id" uuid NOT NULL,
        "confidence_score" decimal(5, 2),
        "created_at" timestamptz DEFAULT NOW(),
        CONSTRAINT "fk_academy_skill_tags_academy_skill" 
          FOREIGN KEY ("academy_skill_id") 
          REFERENCES "academy_skills"("id") 
          ON DELETE CASCADE,
        CONSTRAINT "fk_academy_skill_tags_tag" 
          FOREIGN KEY ("tag_id") 
          REFERENCES "tags"("id") 
          ON DELETE CASCADE
      )
    `);

    // Create unique constraint for skill-tag pair
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_academy_skill_tags_skill_tag_unique" 
      ON "academy_skill_tags"("academy_skill_id", "tag_id")
    `);

    // Create indexes for foreign keys
    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_tags_academy_skill_id" 
      ON "academy_skill_tags"("academy_skill_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_tags_tag_id" 
      ON "academy_skill_tags"("tag_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skill_tags_tag_id"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_tags_academy_skill_id"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_tags_skill_tag_unique"`);
    await queryRunner.query(`DROP TABLE "academy_skill_tags"`);
  }
}
