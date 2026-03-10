import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedAcademySkillVersionsFromExistingSkills1771200000001 implements MigrationInterface {
  name = 'SeedAcademySkillVersionsFromExistingSkills1771200000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "academy_skill_versions" (
        "id",
        "skill_id",
        "version_number",
        "name",
        "description",
        "content",
        "type",
        "created_at",
        "updated_at"
      )
      SELECT
        uuid_generate_v4(),
        s."id",
        '1.0.0',
        s."name",
        s."description",
        s."content",
        COALESCE(s."type", 'skill'),
        s."created_at",
        s."updated_at"
      FROM "academy_skills" s
      WHERE NOT EXISTS (
        SELECT 1 FROM "academy_skill_versions" v
        WHERE v."skill_id" = s."id"
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "academy_skill_versions" v
      WHERE v."version_number" = '1.0.0'
      AND (
        SELECT COUNT(*) FROM "academy_skill_versions" v2
        WHERE v2."skill_id" = v."skill_id"
      ) = 1
    `);
  }
}
