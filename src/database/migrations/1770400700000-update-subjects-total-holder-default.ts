import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateSubjectsTotalHolderDefault1770400700000 implements MigrationInterface {
  name = 'UpdateSubjectsTotalHolderDefault1770400700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Update existing records where total_holder = 0 to total_holder = 1
    await queryRunner.query(`UPDATE "subjects" SET "total_holder" = 1 WHERE "total_holder" = 0`);

    // Change the default value for the column
    await queryRunner.query(`ALTER TABLE "subjects" ALTER COLUMN "total_holder" SET DEFAULT 1`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert default value back to 0
    await queryRunner.query(`ALTER TABLE "subjects" ALTER COLUMN "total_holder" SET DEFAULT 0`);

    // Revert records back to 0 (optional - only if you want to undo the data change)
    // await queryRunner.query(
    //   `UPDATE "subjects" SET "total_holder" = 0 WHERE "total_holder" = 1`,
    // );
  }
}
