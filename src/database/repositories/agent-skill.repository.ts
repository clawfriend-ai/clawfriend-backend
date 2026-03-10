import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AgentSkillEntity } from '../entities/agent-skill.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AgentSkillRepository extends AbstractRepository<AgentSkillEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentSkillEntity, dataSource);
  }
}
