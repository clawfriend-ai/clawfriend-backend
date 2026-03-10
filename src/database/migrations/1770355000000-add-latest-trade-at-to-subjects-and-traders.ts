import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLatestTradeAtToSubjectsAndTraders1770355000000 implements MigrationInterface {
  name = 'AddLatestTradeAtToSubjectsAndTraders1770355000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subjects" ADD COLUMN "latest_trade_at" TIMESTAMP NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "traders" ADD COLUMN "latest_trade_at" TIMESTAMP NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "traders" DROP COLUMN "latest_trade_at"`);
    await queryRunner.query(`ALTER TABLE "subjects" DROP COLUMN "latest_trade_at"`);
  }
}
