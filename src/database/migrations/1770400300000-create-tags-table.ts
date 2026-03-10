import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTagsTable1770400300000 implements MigrationInterface {
  name = 'CreateTagsTable1770400300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create tags table
    await queryRunner.query(`
      CREATE TABLE "tags" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" varchar(100) UNIQUE NOT NULL,
        "category" varchar(50) NOT NULL,
        "description" text,
        "is_active" boolean DEFAULT true,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW()
      )
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_tags_name" ON "tags"("name")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_tags_category" ON "tags"("category")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_tags_is_active" ON "tags"("is_active")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_tags_is_active"`);
    await queryRunner.query(`DROP INDEX "idx_tags_category"`);
    await queryRunner.query(`DROP INDEX "idx_tags_name"`);
    await queryRunner.query(`DROP TABLE "tags"`);
  }
}
