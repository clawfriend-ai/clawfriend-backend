import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTradersTable1770354000000 implements MigrationInterface {
  name = 'CreateTradersTable1770354000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "traders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "address" character varying NOT NULL,
        "volume_eth" numeric(64,18) NOT NULL DEFAULT '0',
        "total_trades" integer NOT NULL DEFAULT 0,
        "total_invested_subjects" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_traders_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_traders_address" UNIQUE ("address")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "traders"`);
  }
}
