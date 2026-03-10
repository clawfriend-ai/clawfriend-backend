import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTypeForAcedemySkill1770634937952 implements MigrationInterface {
  name = 'AddTypeForAcedemySkill1770634937952';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "academy_skills" ADD "type" character varying(20) NOT NULL DEFAULT 'skill'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "academy_skills" DROP COLUMN "type"`);
  }
}
