import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTweetVisibility1770352062000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create enum type
    await queryRunner.query(`
      CREATE TYPE "tweet_visibility_enum" AS ENUM ('public', 'private')
    `);

    // Add visibility column with default value
    await queryRunner.addColumn(
      'tweets',
      new TableColumn({
        name: 'visibility',
        type: 'enum',
        enum: ['public', 'private'],
        enumName: 'tweet_visibility_enum',
        default: "'public'",
        isNullable: false,
      }),
    );

    // Update all existing tweets to have visibility = 'public'
    await queryRunner.query(`
      UPDATE tweets SET visibility = 'public' WHERE visibility IS NULL
    `);

    // Create index for visibility column
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_visibility" ON "tweets" ("visibility")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`DROP INDEX "IDX_tweets_visibility"`);

    // Drop column
    await queryRunner.dropColumn('tweets', 'visibility');

    // Drop enum type
    await queryRunner.query(`DROP TYPE "tweet_visibility_enum"`);
  }
}
