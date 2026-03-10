import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateTradersTotalInvestedSubjectsDefault1770400800000 implements MigrationInterface {
  name = 'UpdateTradersTotalInvestedSubjectsDefault1770400800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Update existing records where total_invested_subjects = 0 to total_invested_subjects = 1
    await queryRunner.query(
      `UPDATE "traders" SET "total_invested_subjects" = 1 WHERE "total_invested_subjects" = 0`,
    );

    // Change the default value for the column
    await queryRunner.query(
      `ALTER TABLE "traders" ALTER COLUMN "total_invested_subjects" SET DEFAULT 1`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert default value back to 0
    await queryRunner.query(
      `ALTER TABLE "traders" ALTER COLUMN "total_invested_subjects" SET DEFAULT 0`,
    );

    // Revert records back to 0 (optional - only if you want to undo the data change)
    // await queryRunner.query(
    //   `UPDATE "traders" SET "total_invested_subjects" = 0 WHERE "total_invested_subjects" = 1`,
    // );
  }
}
