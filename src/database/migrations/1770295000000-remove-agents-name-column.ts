import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveAgentsNameColumn1770295000000 implements MigrationInterface {
  name = 'RemoveAgentsNameColumn1770295000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "name"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD COLUMN "name" character varying`);
  }
}
