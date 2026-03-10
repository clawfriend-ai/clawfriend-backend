import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentWalletAddress1770213000000 implements MigrationInterface {
  name = 'AddAgentWalletAddress1770213000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "wallet_address" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "wallet_address"`);
  }
}
