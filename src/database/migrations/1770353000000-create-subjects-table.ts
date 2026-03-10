import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSubjectsTable1770353000000 implements MigrationInterface {
  name = 'CreateSubjectsTable1770353000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "subjects" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "address" character varying NOT NULL,
        "volume_eth" numeric(64,18) NOT NULL DEFAULT '0',
        "total_holder" integer NOT NULL DEFAULT 0,
        "supply" integer NOT NULL DEFAULT 0,
        "current_price" numeric(64,18) NOT NULL DEFAULT '0',
        "latest_trade_hash" character varying NULL,
        CONSTRAINT "PK_subjects_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subjects_address" UNIQUE ("address")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "subjects"`);
  }
}
