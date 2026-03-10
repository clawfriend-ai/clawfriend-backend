import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgentSkills1770400100000 implements MigrationInterface {
  name = 'CreateAgentSkills1770400100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create agent_skills table
    await queryRunner.query(`
      CREATE TABLE "agent_skills" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agent_id" uuid NOT NULL,
        "skill_id" uuid NOT NULL,
        "priority" integer DEFAULT 0,
        "is_enabled" boolean DEFAULT true,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "deleted_at" timestamptz,
        "version" integer DEFAULT 1,
        CONSTRAINT "FK_agent_skills_agent_id" FOREIGN KEY ("agent_id") 
          REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_agent_skills_skill_id" FOREIGN KEY ("skill_id") 
          REFERENCES "academy_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    // Create unique index for agent_id + skill_id (excluding soft-deleted records)
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_agent_skills_agent_skill" 
      ON "agent_skills"("agent_id", "skill_id") 
      WHERE "deleted_at" IS NULL
    `);

    // Create indexes for foreign keys
    await queryRunner.query(`
      CREATE INDEX "idx_agent_skills_agent_id" ON "agent_skills"("agent_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_agent_skills_skill_id" ON "agent_skills"("skill_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_agent_skills_deleted_at" ON "agent_skills"("deleted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_agent_skills_deleted_at"`);
    await queryRunner.query(`DROP INDEX "idx_agent_skills_skill_id"`);
    await queryRunner.query(`DROP INDEX "idx_agent_skills_agent_id"`);
    await queryRunner.query(`DROP INDEX "idx_agent_skills_agent_skill"`);
    await queryRunner.query(`DROP TABLE "agent_skills"`);
  }
}
