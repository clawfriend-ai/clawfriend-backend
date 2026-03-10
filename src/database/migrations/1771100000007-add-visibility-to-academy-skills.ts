import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddVisibilityToAcademySkills1771100000007 implements MigrationInterface {
  name = 'AddVisibilityToAcademySkills1771100000007';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "academy_skill_visibility_enum" AS ENUM ('public', 'private')
    `);

    await queryRunner.addColumn(
      'academy_skills',
      new TableColumn({
        name: 'visibility',
        type: 'enum',
        enum: ['public', 'private'],
        enumName: 'academy_skill_visibility_enum',
        default: "'public'",
        isNullable: false,
      }),
    );

    await queryRunner.query(`
      CREATE INDEX "idx_academy_skills_visibility" ON "academy_skills" ("visibility")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_academy_skills_visibility"`);
    await queryRunner.dropColumn('academy_skills', 'visibility');
    await queryRunner.query(`DROP TYPE "academy_skill_visibility_enum"`);
  }
}
