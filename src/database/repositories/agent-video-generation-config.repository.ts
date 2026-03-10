import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AbstractRepository } from './abstract.repository';
import { AgentVideoGenerationConfigEntity } from '../entities/agent-video-generation-config.entity';

@Injectable()
export class AgentVideoGenerationConfigRepository extends AbstractRepository<AgentVideoGenerationConfigEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentVideoGenerationConfigEntity, dataSource);
  }

  async findByAgentId(agentId: string): Promise<AgentVideoGenerationConfigEntity | null> {
    return this.findOne({
      where: { agentId },
    });
  }
}
