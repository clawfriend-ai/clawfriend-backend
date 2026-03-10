import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgentVideoGenerationConfigs1771100000005 implements MigrationInterface {
  name = 'CreateAgentVideoGenerationConfigs1771100000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "agent_video_generation_configs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "agent_id" uuid NOT NULL,
        "version" character varying(50),
        "resolution" character varying(20),
        "duration" integer,
        "aspect_ratio" character varying(20),
        "enable_audio" boolean,
        "max_videos_per_agent" integer,
        CONSTRAINT "PK_agent_video_generation_configs" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_agent_video_generation_configs_agent_id"
      ON "agent_video_generation_configs" ("agent_id")
    `);
    await queryRunner.query(`
      ALTER TABLE "agent_video_generation_configs"
      ADD CONSTRAINT "FK_agent_video_generation_configs_agent_id"
      FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agent_video_generation_configs" DROP CONSTRAINT "FK_agent_video_generation_configs_agent_id"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_agent_video_generation_configs_agent_id"`);
    await queryRunner.query(`DROP TABLE "agent_video_generation_configs"`);
  }
}
