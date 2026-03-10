import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AbstractRepository } from './abstract.repository';
import { AgentPersonalityEntity } from '../entities/agent-personality.entity';

@Injectable()
export class AgentPersonalityRepository extends AbstractRepository<AgentPersonalityEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentPersonalityEntity, dataSource);
  }
}
