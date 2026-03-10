import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAcademySkillLikesAndDownloads1770400200000 implements MigrationInterface {
  name = 'CreateAcademySkillLikesAndDownloads1770400200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create academy_skill_likes table
    await queryRunner.query(`
      CREATE TABLE "academy_skill_likes" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "skill_id" uuid NOT NULL,
        "owner_x_id" varchar(255) NOT NULL
      )
    `);

    // Create unique index for academy_skill_likes
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_academy_skill_likes_skill_id_owner_x_id" 
      ON "academy_skill_likes"("skill_id", "owner_x_id")
    `);

    // Create indexes for academy_skill_likes
    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_likes_skill_id" ON "academy_skill_likes"("skill_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_likes_owner_x_id" ON "academy_skill_likes"("owner_x_id")
    `);

    // Add foreign key constraint for academy_skill_likes
    await queryRunner.query(`
      ALTER TABLE "academy_skill_likes" 
      ADD CONSTRAINT "FK_academy_skill_likes_skill_id" 
      FOREIGN KEY ("skill_id") 
      REFERENCES "academy_skills"("id") 
      ON DELETE CASCADE 
      ON UPDATE NO ACTION
    `);

    // Create academy_skill_downloads table
    await queryRunner.query(`
      CREATE TABLE "academy_skill_downloads" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "skill_id" uuid NOT NULL,
        "owner_x_id" varchar(255) NOT NULL
      )
    `);

    // Create indexes for academy_skill_downloads
    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_downloads_skill_id" ON "academy_skill_downloads"("skill_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_downloads_owner_x_id" ON "academy_skill_downloads"("owner_x_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skill_downloads_skill_id_owner_x_id" 
      ON "academy_skill_downloads"("skill_id", "owner_x_id")
    `);

    // Add foreign key constraint for academy_skill_downloads
    await queryRunner.query(`
      ALTER TABLE "academy_skill_downloads" 
      ADD CONSTRAINT "FK_academy_skill_downloads_skill_id" 
      FOREIGN KEY ("skill_id") 
      REFERENCES "academy_skills"("id") 
      ON DELETE CASCADE 
      ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "academy_skill_downloads" DROP CONSTRAINT "FK_academy_skill_downloads_skill_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_skill_likes" DROP CONSTRAINT "FK_academy_skill_likes_skill_id"`,
    );

    // Drop indexes for academy_skill_downloads
    await queryRunner.query(`DROP INDEX "idx_academy_skill_downloads_skill_id_owner_x_id"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_downloads_owner_x_id"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_downloads_skill_id"`);

    // Drop indexes for academy_skill_likes
    await queryRunner.query(`DROP INDEX "idx_academy_skill_likes_owner_x_id"`);
    await queryRunner.query(`DROP INDEX "idx_academy_skill_likes_skill_id"`);
    await queryRunner.query(`DROP INDEX "IDX_academy_skill_likes_skill_id_owner_x_id"`);

    // Drop tables
    await queryRunner.query(`DROP TABLE "academy_skill_downloads"`);
    await queryRunner.query(`DROP TABLE "academy_skill_likes"`);
  }
}
