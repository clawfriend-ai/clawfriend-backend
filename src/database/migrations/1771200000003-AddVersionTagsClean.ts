import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVersionTagsClean1771200000003 implements MigrationInterface {
  name = 'AddVersionTagsClean1771200000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create academy_skill_version_tags table
    await queryRunner.query(
      `CREATE TABLE "academy_skill_version_tags" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(), 
        "version_id" uuid NOT NULL, 
        "tag_id" uuid NOT NULL, 
        "confidence_score" numeric(5,2), 
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), 
        CONSTRAINT "PK_edf8da56885013ccb350de7fbcb" PRIMARY KEY ("id")
      )`,
    );

    // 2. Create indexes for academy_skill_version_tags
    await queryRunner.query(
      `CREATE INDEX "idx_academy_skill_version_tags_tag_id" ON "academy_skill_version_tags" ("tag_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_academy_skill_version_tags_version_id" ON "academy_skill_version_tags" ("version_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_779867880bcdc0a59f157a3118" ON "academy_skill_version_tags" ("version_id", "tag_id")`,
    );

    // 3. Add tags_generated_at column to academy_skill_versions
    await queryRunner.query(
      `ALTER TABLE "academy_skill_versions" ADD "tags_generated_at" TIMESTAMP WITH TIME ZONE`,
    );

    // 4. Create index for tags_generated_at
    await queryRunner.query(
      `CREATE INDEX "idx_academy_skill_versions_tags_generated_at" ON "academy_skill_versions" ("tags_generated_at")`,
    );

    // 5. Add foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "academy_skill_version_tags" ADD CONSTRAINT "FK_ad05700dd8d29d38a1739adc603" FOREIGN KEY ("version_id") REFERENCES "academy_skill_versions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_skill_version_tags" ADD CONSTRAINT "FK_ef040732dd40eec00dd6f853d8b" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "academy_skill_version_tags" DROP CONSTRAINT "FK_ef040732dd40eec00dd6f853d8b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_skill_version_tags" DROP CONSTRAINT "FK_ad05700dd8d29d38a1739adc603"`,
    );

    // 2. Drop index for tags_generated_at
    await queryRunner.query(`DROP INDEX "public"."idx_academy_skill_versions_tags_generated_at"`);

    // 3. Drop tags_generated_at column
    await queryRunner.query(`ALTER TABLE "academy_skill_versions" DROP COLUMN "tags_generated_at"`);

    // 4. Drop indexes for academy_skill_version_tags
    await queryRunner.query(`DROP INDEX "public"."IDX_779867880bcdc0a59f157a3118"`);
    await queryRunner.query(`DROP INDEX "public"."idx_academy_skill_version_tags_version_id"`);
    await queryRunner.query(`DROP INDEX "public"."idx_academy_skill_version_tags_tag_id"`);

    // 5. Drop academy_skill_version_tags table
    await queryRunner.query(`DROP TABLE "academy_skill_version_tags"`);
  }
}
