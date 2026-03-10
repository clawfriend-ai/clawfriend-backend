import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndexForLatestVersionLookup1771200000004 implements MigrationInterface {
  name = 'AddIndexForLatestVersionLookup1771200000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create composite index for efficient latest version lookup
    // This index helps with queries that need to find the latest version per skill
    await queryRunner.query(
      `CREATE INDEX "idx_academy_skill_versions_skill_created_desc" 
       ON "academy_skill_versions" ("skill_id", "created_at" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_academy_skill_versions_skill_created_desc"`);
  }
}
