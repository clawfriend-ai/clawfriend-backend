import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAcademySkillVersions1771100000006 implements MigrationInterface {
  name = 'CreateAcademySkillVersions1771100000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "academy_skill_versions" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "skill_id" uuid NOT NULL,
        "version_number" integer NOT NULL,
        "name" varchar(255) NOT NULL,
        "description" text,
        "content" text NOT NULL,
        "type" varchar(20) DEFAULT 'skill',
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        CONSTRAINT "FK_academy_skill_versions_skill_id" FOREIGN KEY ("skill_id")
          REFERENCES "academy_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_versions_skill_id"
      ON "academy_skill_versions"("skill_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_academy_skill_versions_skill_version"
      ON "academy_skill_versions"("skill_id", "version_number")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skill_versions_skill_version"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_versions_skill_id"`);
    await queryRunner.query(`DROP TABLE "academy_skill_versions"`);
  }
}
