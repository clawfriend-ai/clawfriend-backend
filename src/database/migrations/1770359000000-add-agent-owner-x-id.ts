import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentOwnerXId1770359000000 implements MigrationInterface {
  name = 'AddAgentOwnerXId1770359000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_id" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_id"`);
  }
}
