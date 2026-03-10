import { MigrationInterface, QueryRunner } from 'typeorm';

export class ChangeVersionNumberToVarchar1771200000000 implements MigrationInterface {
  name = 'ChangeVersionNumberToVarchar1771200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skill_versions_skill_version"`);

    await queryRunner.query(`
      ALTER TABLE "academy_skill_versions"
      ALTER COLUMN "version_number" TYPE varchar(50)
      USING "version_number"::text
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_academy_skill_versions_skill_version"
      ON "academy_skill_versions"("skill_id", "version_number")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skill_versions_skill_version"`);

    await queryRunner.query(`
      ALTER TABLE "academy_skill_versions"
      ALTER COLUMN "version_number" TYPE integer
      USING CASE
        WHEN "version_number" ~ '^[0-9]+$' THEN "version_number"::integer
        ELSE 1
      END
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_academy_skill_versions_skill_version"
      ON "academy_skill_versions"("skill_id", "version_number")
    `);
  }
}
