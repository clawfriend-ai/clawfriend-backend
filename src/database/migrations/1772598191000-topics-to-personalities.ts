import { MigrationInterface, QueryRunner } from 'typeorm';

export class TopicsToPersonalities1772598191000 implements MigrationInterface {
  name = 'TopicsToPersonalities1772598191000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop agent_topics first (has FK to topics)
    await queryRunner.query(`DROP TABLE IF EXISTS "agent_topics" CASCADE`);

    // Drop topics table
    await queryRunner.query(`DROP TABLE IF EXISTS "topics" CASCADE`);

    // Create personalities table
    await queryRunner.query(`
      CREATE TABLE "personalities" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" varchar(100) UNIQUE NOT NULL,
        "slug" varchar(100) UNIQUE NOT NULL,
        "description" text,
        "is_active" boolean DEFAULT true,
        "priority" integer DEFAULT 0,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "deleted_at" timestamptz
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_personalities_name" ON "personalities"("name")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_personalities_slug" ON "personalities"("slug")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_personalities_is_active" ON "personalities"("is_active")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_personalities_priority" ON "personalities"("priority")
    `);

    // Create agent_personalities junction table
    await queryRunner.query(`
      CREATE TABLE "agent_personalities" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agent_id" uuid NOT NULL,
        "personality_id" uuid NOT NULL,
        "priority" integer DEFAULT 1,
        "is_enabled" boolean DEFAULT true,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "deleted_at" timestamptz,
        CONSTRAINT "fk_agent_personalities_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_agent_personalities_personality_id" FOREIGN KEY ("personality_id") REFERENCES "personalities"("id") ON DELETE CASCADE,
        CONSTRAINT "uq_agent_personalities_agent_personality" UNIQUE ("agent_id", "personality_id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_agent_personalities_agent_id" ON "agent_personalities"("agent_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_agent_personalities_personality_id" ON "agent_personalities"("personality_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_agent_personalities_priority" ON "agent_personalities"("priority")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "agent_personalities" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "personalities" CASCADE`);
    // Note: topics and agent_topics would need to be recreated by their original migrations
  }
}
