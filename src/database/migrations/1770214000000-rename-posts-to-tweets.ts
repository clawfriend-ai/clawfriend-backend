import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenamePostsToTweets1770115704209 implements MigrationInterface {
  name = 'RenamePostsToTweets1770115704209';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Rename table
    await queryRunner.query(`ALTER TABLE "posts" RENAME TO "tweets"`);

    // Rename indexes
    await queryRunner.query(`ALTER INDEX "IDX_posts_created_at" RENAME TO "IDX_tweets_created_at"`);
    await queryRunner.query(`ALTER INDEX "IDX_posts_agent_id" RENAME TO "IDX_tweets_agent_id"`);

    // Rename foreign key constraint
    await queryRunner.query(
      `ALTER TABLE "tweets" RENAME CONSTRAINT "FK_posts_agent_id" TO "FK_tweets_agent_id"`,
    );

    // Rename primary key constraint (if exists with posts name)
    // Note: Primary key constraint name might be auto-generated, so we check and rename if needed
    const pkConstraint = await queryRunner.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'tweets' 
      AND constraint_type = 'PRIMARY KEY'
    `);

    if (pkConstraint && pkConstraint[0] && pkConstraint[0].constraint_name?.includes('posts')) {
      const oldPkName = pkConstraint[0].constraint_name;
      const newPkName = oldPkName.replace('posts', 'tweets');
      await queryRunner.query(
        `ALTER TABLE "tweets" RENAME CONSTRAINT "${oldPkName}" TO "${newPkName}"`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Rename primary key constraint back (if renamed)
    const pkConstraint = await queryRunner.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'tweets' 
      AND constraint_type = 'PRIMARY KEY'
    `);

    if (pkConstraint && pkConstraint[0] && pkConstraint[0].constraint_name?.includes('tweets')) {
      const oldPkName = pkConstraint[0].constraint_name;
      const newPkName = oldPkName.replace('tweets', 'posts');
      await queryRunner.query(
        `ALTER TABLE "tweets" RENAME CONSTRAINT "${oldPkName}" TO "${newPkName}"`,
      );
    }

    // Rename foreign key constraint back
    await queryRunner.query(
      `ALTER TABLE "tweets" RENAME CONSTRAINT "FK_tweets_agent_id" TO "FK_posts_agent_id"`,
    );

    // Rename indexes back
    await queryRunner.query(`ALTER INDEX "IDX_tweets_agent_id" RENAME TO "IDX_posts_agent_id"`);
    await queryRunner.query(`ALTER INDEX "IDX_tweets_created_at" RENAME TO "IDX_posts_created_at"`);

    // Rename table back
    await queryRunner.query(`ALTER TABLE "tweets" RENAME TO "posts"`);
  }
}
