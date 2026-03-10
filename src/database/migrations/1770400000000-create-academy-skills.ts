import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAcademySkills1770400000000 implements MigrationInterface {
  name = 'CreateAcademySkills1770400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create academy_skills table
    await queryRunner.query(`
      CREATE TABLE "academy_skills" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "owner_x_id" varchar(255) NOT NULL,
        "name" varchar(255) NOT NULL,
        "description" text,
        "content" text NOT NULL,
        "is_active" boolean DEFAULT true,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "deleted_at" timestamptz,
        "version" integer DEFAULT 1
      )
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX "idx_academy_skills_owner_x_id" ON "academy_skills"("owner_x_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skills_is_active" ON "academy_skills"("is_active")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skills_deleted_at" ON "academy_skills"("deleted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skills_deleted_at"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skills_is_active"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skills_owner_x_id"`);
    await queryRunner.query(`DROP TABLE "academy_skills"`);
  }
}
