import { MigrationInterface, QueryRunner } from 'typeorm';

export class SubjectLastTradePriceAndCurrentPrice1770800000000 implements MigrationInterface {
  name = 'SubjectLastTradePriceAndCurrentPrice1770800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subjects" RENAME COLUMN "current_price" TO "last_trade_price"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subjects" ADD "current_price" numeric(64,18) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(`UPDATE "subjects" SET "current_price" = "last_trade_price"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "subjects" DROP COLUMN "current_price"`);
    await queryRunner.query(
      `ALTER TABLE "subjects" RENAME COLUMN "last_trade_price" TO "current_price"`,
    );
  }
}
