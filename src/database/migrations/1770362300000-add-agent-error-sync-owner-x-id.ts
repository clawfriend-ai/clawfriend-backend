import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentErrorSyncOwnerXId1770362300000 implements MigrationInterface {
  name = 'AddAgentErrorSyncOwnerXId1770362300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "error_sync_owner_x_id" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "error_sync_owner_x_id"`);
  }
}
