import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentHoldingValue1770400900000 implements MigrationInterface {
  name = 'AddAgentHoldingValue1770400900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agents" ADD COLUMN "holding_value_bnb" decimal(64,18) NOT NULL DEFAULT '0'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "holding_value_bnb"`);
  }
}
